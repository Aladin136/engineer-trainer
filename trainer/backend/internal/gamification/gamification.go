package gamification

import (
	_ "embed"
	"encoding/json"
	"math"
	"time"
)

//go:embed gamification.json
var rawConfig []byte

// ---- Config structs (mirror shared/gamification.json) ----

type ratingMap struct {
	Again float64 `json:"again"`
	Hard  float64 `json:"hard"`
	Good  float64 `json:"good"`
	Easy  float64 `json:"easy"`
}

func (r ratingMap) get(rating string) float64 {
	switch rating {
	case "again":
		return r.Again
	case "hard":
		return r.Hard
	case "good":
		return r.Good
	case "easy":
		return r.Easy
	}
	return 0
}

type XPConfig struct {
	BaseSenior            int       `json:"baseSenior"`
	BaseArchitect         int       `json:"baseArchitect"`
	MCQMultiplier         float64   `json:"mcqMultiplier"`
	FirstTimeBonus        int       `json:"firstTimeBonus"`
	SelfRatingMultiplier  ratingMap `json:"selfRatingMultiplier"`
	StreakDailyBonus      int       `json:"streakDailyBonus"`
	StreakMaxBonusPerAns  int       `json:"streakMaxBonusPerAnswer"`
	StreakBonusCapDays    int       `json:"streakBonusCap"`
}

type LevelThreshold struct {
	Level int    `json:"level"`
	MinXP int    `json:"minXp"`
	Title string `json:"title"`
}

type ReviewConfig struct {
	IntervalsDays            ratingMap `json:"intervalsDays"`
	RepeatMultipliers        ratingMap `json:"repeatMultipliers"`
	MaxIntervalDays          float64   `json:"maxIntervalDays"`
	MasteredAfterRating      []string  `json:"masteredAfterRating"`
	MasteredConsecutiveReq   int       `json:"masteredConsecutiveRequired"`
	MasteredMinIntervalDays  float64   `json:"masteredMinIntervalDays"`
}

type StreakConfig struct {
	ResetAfterMissedDays int  `json:"resetAfterMissedDays"`
	FreezeAllowed        bool `json:"freezeAllowed"`
	FreezeTokensInitial  int  `json:"freezeTokensInitial"`
	FreezeUnlockLevel    int  `json:"freezeUnlockLevel"`
	BonusPerDay          int  `json:"bonusPerDay"`
	MaxBonus             int  `json:"maxBonus"`
	BonusCapStreakDays   int  `json:"bonusCapStreakDays"`
}

type Criteria struct {
	Type         string  `json:"type"`
	Value        float64 `json:"value"`
	Direction    string  `json:"direction"`
	BeforeHourUtc *int   `json:"beforeHourUtc"`
	AfterHourUtc  *int   `json:"afterHourUtc"`
}

type Badge struct {
	Code        string   `json:"code"`
	Title       string   `json:"title"`
	Description string   `json:"description"`
	Icon        string   `json:"icon"`
	Criteria    Criteria `json:"criteria"`
	HasProgress bool     `json:"hasProgress"`
}

type Config struct {
	XP     XPConfig         `json:"xp"`
	Levels struct {
		Thresholds []LevelThreshold `json:"thresholds"`
	} `json:"levels"`
	Streak StreakConfig `json:"streak"`
	Review ReviewConfig `json:"review"`
	Badges []Badge      `json:"badges"`
}

// Engine wraps the parsed config with behaviour.
type Engine struct {
	Cfg Config
}

func New() (*Engine, error) {
	var c Config
	if err := json.Unmarshal(rawConfig, &c); err != nil {
		return nil, err
	}
	return &Engine{Cfg: c}, nil
}

// LevelForXP returns the level number for a given total XP.
func (e *Engine) LevelForXP(xp int) int {
	level := 1
	for _, t := range e.Cfg.Levels.Thresholds {
		if xp >= t.MinXP {
			level = t.Level
		}
	}
	return level
}

func (e *Engine) TitleForLevel(level int) string {
	title := ""
	for _, t := range e.Cfg.Levels.Thresholds {
		if t.Level == level {
			return t.Title
		}
	}
	return title
}

// minXPForLevel / next threshold helpers for progress bars.
func (e *Engine) LevelProgress(xp int) (pct float64, xpToNext int) {
	level := e.LevelForXP(xp)
	var curMin, nextMin int
	curMin = 0
	nextMin = -1
	for _, t := range e.Cfg.Levels.Thresholds {
		if t.Level == level {
			curMin = t.MinXP
		}
		if t.Level == level+1 {
			nextMin = t.MinXP
		}
	}
	if nextMin < 0 {
		return 100, 0
	}
	span := nextMin - curMin
	if span <= 0 {
		return 100, 0
	}
	pct = float64(xp-curMin) / float64(span) * 100
	if pct < 0 {
		pct = 0
	}
	if pct > 100 {
		pct = 100
	}
	return pct, nextMin - xp
}

// Correct decides whether an attempt counts as "correct".
func Correct(qtype, rating string, mcqCorrect bool) bool {
	if qtype == "mcq" {
		return mcqCorrect
	}
	return rating == "good" || rating == "easy"
}

// ComputeXP returns XP awarded for an attempt.
func (e *Engine) ComputeXP(level, qtype, rating string, mcqCorrect, firstTime bool, streakCount int) int {
	base := e.Cfg.XP.BaseSenior
	if level == "architect" {
		base = e.Cfg.XP.BaseArchitect
	}

	var earned float64
	if qtype == "mcq" {
		if mcqCorrect {
			earned = float64(base) * e.Cfg.XP.MCQMultiplier
		} else {
			earned = 0
		}
	} else {
		earned = float64(base) * e.Cfg.XP.SelfRatingMultiplier.get(rating)
	}

	if earned <= 0 {
		return 0
	}

	if firstTime {
		earned += float64(e.Cfg.XP.FirstTimeBonus)
	}

	// streak bonus
	bonus := streakCount * e.Cfg.Streak.BonusPerDay
	if e.Cfg.Streak.MaxBonus > 0 && bonus > e.Cfg.Streak.MaxBonus {
		bonus = e.Cfg.Streak.MaxBonus
	}
	earned += float64(bonus)

	return int(math.Round(earned))
}

// ReviewState is the spaced-repetition state after an attempt.
type ReviewState struct {
	IntervalDays    float64
	NextReviewAt    time.Time
	ConsecutiveGood int
	Mastered        bool
}

// NextReview computes new SR scheduling from previous state and the rating.
func (e *Engine) NextReview(prevInterval float64, prevConsecutive int, rating string, now time.Time) ReviewState {
	r := e.Cfg.Review
	var interval float64
	consecutive := prevConsecutive

	switch rating {
	case "again":
		interval = r.IntervalsDays.Again
		consecutive = 0
	case "hard":
		if prevInterval > 0 {
			interval = prevInterval * r.RepeatMultipliers.Hard
		} else {
			interval = r.IntervalsDays.Hard
		}
		consecutive = 0
	case "good":
		if prevInterval > 0 {
			interval = prevInterval * r.RepeatMultipliers.Good
		} else {
			interval = r.IntervalsDays.Good
		}
		consecutive++
	case "easy":
		if prevInterval > 0 {
			interval = prevInterval * r.RepeatMultipliers.Easy
		} else {
			interval = r.IntervalsDays.Easy
		}
		consecutive++
	default:
		interval = r.IntervalsDays.Good
	}

	if r.MaxIntervalDays > 0 && interval > r.MaxIntervalDays {
		interval = r.MaxIntervalDays
	}

	mastered := false
	if containsStr(r.MasteredAfterRating, rating) &&
		consecutive >= r.MasteredConsecutiveReq &&
		interval >= r.MasteredMinIntervalDays {
		mastered = true
	}

	next := now.Add(time.Duration(interval * 24 * float64(time.Hour)))
	return ReviewState{
		IntervalDays:    interval,
		NextReviewAt:    next,
		ConsecutiveGood: consecutive,
		Mastered:        mastered,
	}
}

func containsStr(s []string, v string) bool {
	for _, x := range s {
		if x == v {
			return true
		}
	}
	return false
}

// ---- Achievements ----

// Stats is the aggregate snapshot used to evaluate badges.
type Stats struct {
	AnswersTotal   int
	CurrentStreak  int
	LongestStreak  int
	Level          int
	MasteredByDir  map[string]int
	TotalByDir     map[string]int
	MorningAnswers int
	NightAnswers   int
	AnswersToday   int
	MaxGapDays     int
	SessionPerfect int
	SessionEasy    int
}

// AchievementView is returned to the frontend.
type AchievementView struct {
	ID          string     `json:"id"`
	Title       string     `json:"title"`
	Description string     `json:"description"`
	Icon        string     `json:"icon"`
	UnlockedAt  *time.Time `json:"unlockedAt,omitempty"`
	Progress    *int       `json:"progress,omitempty"`
	MaxProgress *int       `json:"maxProgress,omitempty"`
}

// badgeProgress returns (current, target, unlocked) for a badge given stats.
func (e *Engine) badgeProgress(b Badge, s Stats) (int, int, bool) {
	c := b.Criteria
	switch c.Type {
	case "answers_total":
		return s.AnswersTotal, int(c.Value), s.AnswersTotal >= int(c.Value)
	case "streak_days":
		return s.LongestStreak, int(c.Value), s.LongestStreak >= int(c.Value)
	case "level_reached":
		return s.Level, int(c.Value), s.Level >= int(c.Value)
	case "morning_answers":
		return s.MorningAnswers, int(c.Value), s.MorningAnswers >= int(c.Value)
	case "night_answers":
		return s.NightAnswers, int(c.Value), s.NightAnswers >= int(c.Value)
	case "answers_in_day":
		return s.AnswersToday, int(c.Value), s.AnswersToday >= int(c.Value)
	case "comeback_after_days":
		return s.MaxGapDays, int(c.Value), s.MaxGapDays >= int(c.Value)
	case "perfect_session":
		return s.SessionPerfect, int(c.Value), s.SessionPerfect >= int(c.Value)
	case "all_easy_in_session":
		return s.SessionEasy, int(c.Value), s.SessionEasy >= int(c.Value)
	case "direction_mastered":
		total := s.TotalByDir[c.Direction]
		mastered := s.MasteredByDir[c.Direction]
		target := int(math.Ceil(c.Value * float64(total)))
		if total == 0 {
			return 0, 1, false
		}
		return mastered, target, float64(mastered) >= c.Value*float64(total)
	case "all_directions_mastered":
		done := 0
		for slug, total := range s.TotalByDir {
			if total > 0 && float64(s.MasteredByDir[slug]) >= c.Value*float64(total) {
				done++
			}
		}
		target := len(s.TotalByDir)
		if target == 0 {
			target = 6
		}
		return done, target, done >= target
	}
	return 0, 1, false
}

// EvaluateAll returns the full achievement list (unlocked + progress).
func (e *Engine) EvaluateAll(s Stats, unlocked map[string]time.Time) []AchievementView {
	out := make([]AchievementView, 0, len(e.Cfg.Badges))
	for _, b := range e.Cfg.Badges {
		cur, target, isUnlocked := e.badgeProgress(b, s)
		av := AchievementView{ID: b.Code, Title: b.Title, Description: b.Description, Icon: b.Icon}
		if t, ok := unlocked[b.Code]; ok {
			tt := t
			av.UnlockedAt = &tt
		} else if isUnlocked {
			now := time.Now().UTC()
			av.UnlockedAt = &now
		}
		if b.HasProgress {
			cc, tg := cur, target
			if av.UnlockedAt != nil && cc < tg {
				cc = tg
			}
			av.Progress = &cc
			av.MaxProgress = &tg
		}
		out = append(out, av)
	}
	return out
}

// NewlyUnlocked returns badge codes that are satisfied now but not in alreadyUnlocked.
func (e *Engine) NewlyUnlocked(s Stats, alreadyUnlocked map[string]time.Time) []Badge {
	var res []Badge
	for _, b := range e.Cfg.Badges {
		if _, ok := alreadyUnlocked[b.Code]; ok {
			continue
		}
		if _, _, isUnlocked := e.badgeProgress(b, s); isUnlocked {
			res = append(res, b)
		}
	}
	return res
}
