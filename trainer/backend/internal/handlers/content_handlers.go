package handlers

import (
	"math"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm/clause"

	"trainer/internal/gamification"
	"trainer/internal/models"
)

func (s *Server) ListDirections(c *gin.Context) {
	u, ok := s.currentUser(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}
	var dirs []models.Direction
	s.DB.Order("order_index asc").Find(&dirs)

	out := make([]gin.H, 0, len(dirs))
	for _, d := range dirs {
		var total, answered, mastered int64
		s.DB.Model(&models.Question{}).Where("direction_slug = ?", d.Slug).Count(&total)
		s.DB.Model(&models.UserQuestion{}).Where("user_id = ? AND direction_slug = ?", u.ID, d.Slug).Count(&answered)
		s.DB.Model(&models.UserQuestion{}).Where("user_id = ? AND direction_slug = ? AND mastered = ?", u.ID, d.Slug, true).Count(&mastered)

		pct := 0.0
		if total > 0 {
			pct = float64(answered) / float64(total) * 100
		}
		out = append(out, gin.H{
			"id":             d.ID,
			"slug":           d.Slug,
			"title":          d.Title,
			"description":    d.Description,
			"icon":           d.Icon,
			"color":          d.Color,
			"totalQuestions": total,
			"answeredCount":  answered,
			"masteredCount":  mastered,
			"progressPct":    math.Round(pct),
		})
	}
	c.JSON(http.StatusOK, out)
}

func (s *Server) ListQuestions(c *gin.Context) {
	slug := c.Param("slug")
	mode := c.DefaultQuery("mode", "study")

	var qs []models.Question
	q := s.DB.Where("direction_slug = ?", slug)
	if mode == "quiz" {
		// экзамен: случайные 10 вопросов на сессию
		q = q.Order("random()").Limit(10)
	} else {
		// обучение: весь банк направления по порядку
		q = q.Order("level asc, created_at asc")
	}
	q.Find(&qs)
	c.JSON(http.StatusOK, qs)
}

func (s *Server) GetQuestion(c *gin.Context) {
	id := c.Param("id")
	var q models.Question
	if err := s.DB.First(&q, "id = ?", id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "question not found"})
		return
	}
	c.JSON(http.StatusOK, q)
}

type attemptReq struct {
	QuestionID       string `json:"questionId" binding:"required"`
	SelfRating       string `json:"selfRating"`
	UserAnswer       string `json:"userAnswer"`
	SelectedOptionID string `json:"selectedOptionId"`
}

func (s *Server) SubmitAttempt(c *gin.Context) {
	u, ok := s.currentUser(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}
	var req attemptReq
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	var q models.Question
	if err := s.DB.First(&q, "id = ?", req.QuestionID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "question not found"})
		return
	}

	// mcq correctness
	mcqCorrect := false
	if q.Type == "mcq" {
		for _, o := range q.Options {
			if o.ID == req.SelectedOptionID && o.Correct {
				mcqCorrect = true
				break
			}
		}
	}
	correct := gamification.Correct(q.Type, req.SelfRating, mcqCorrect)

	// effective rating for spaced repetition
	rating := req.SelfRating
	if q.Type == "mcq" {
		if mcqCorrect {
			rating = "good"
		} else {
			rating = "again"
		}
	}

	// first time?
	var prev models.UserQuestion
	firstTime := s.DB.First(&prev, "user_id = ? AND question_id = ?", u.ID, q.ID).Error != nil

	// streak update (once per day on first activity)
	now := time.Now().UTC()
	if u.LastActiveDay == nil || !sameDay(*u.LastActiveDay, now) {
		if u.LastActiveDay != nil && sameDay(*u.LastActiveDay, now.AddDate(0, 0, -1)) {
			u.StreakCount++
		} else {
			u.StreakCount = 1
		}
		if u.StreakCount > u.LongestStreak {
			u.LongestStreak = u.StreakCount
		}
		d := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, time.UTC)
		u.LastActiveDay = &d
	}

	// XP
	xp := s.Engine.ComputeXP(q.Level, q.Type, req.SelfRating, mcqCorrect, firstTime, u.StreakCount)
	u.XP += xp
	prevLevel := u.Level
	u.Level = s.Engine.LevelForXP(u.XP)
	leveledUp := u.Level > prevLevel

	// spaced repetition
	rs := s.Engine.NextReview(prev.IntervalDays, prev.ConsecutiveGood, rating, now)
	uq := models.UserQuestion{
		UserID:          u.ID,
		QuestionID:      q.ID,
		DirectionSlug:   q.DirectionSlug,
		IntervalDays:    rs.IntervalDays,
		ConsecutiveGood: rs.ConsecutiveGood,
		Mastered:        rs.Mastered || prev.Mastered,
		LastRating:      rating,
		Attempts:        prev.Attempts + 1,
		NextReviewAt:    rs.NextReviewAt,
		UpdatedAt:       now,
	}
	// upsert by composite primary key (user_id, question_id)
	s.DB.Clauses(clause.OnConflict{
		Columns: []clause.Column{{Name: "user_id"}, {Name: "question_id"}},
		DoUpdates: clause.AssignmentColumns([]string{
			"direction_slug", "interval_days", "consecutive_good",
			"mastered", "last_rating", "attempts", "next_review_at", "updated_at",
		}),
	}).Create(&uq)

	// record attempt
	att := models.Attempt{
		UserID:           u.ID,
		QuestionID:       q.ID,
		DirectionSlug:    q.DirectionSlug,
		Correct:          correct,
		SelfRating:       req.SelfRating,
		UserAnswer:       req.UserAnswer,
		SelectedOptionID: req.SelectedOptionID,
		XPGained:         xp,
		CreatedAt:        now,
	}
	s.DB.Create(&att)

	s.DB.Save(u)

	// achievements
	unlocked := s.unlockedMap(u.ID)
	stats := s.buildStats(u)
	newly := s.Engine.NewlyUnlocked(stats, unlocked)
	newAch := make([]gin.H, 0, len(newly))
	for _, b := range newly {
		s.DB.Create(&models.UserAchievement{UserID: u.ID, Code: b.Code, UnlockedAt: now})
		newAch = append(newAch, gin.H{
			"id": b.Code, "title": b.Title, "icon": b.Icon, "description": b.Description,
		})
	}

	c.JSON(http.StatusOK, gin.H{
		"correct":         correct,
		"xpGained":        xp,
		"totalXp":         u.XP,
		"level":           u.Level,
		"levelTitle":      s.Engine.TitleForLevel(u.Level),
		"leveledUp":       leveledUp,
		"newAchievements": newAch,
		"streakCount":     u.StreakCount,
		"nextReviewAt":    rs.NextReviewAt,
	})
}

func (s *Server) unlockedMap(userID string) map[string]time.Time {
	var rows []models.UserAchievement
	s.DB.Where("user_id = ?", userID).Find(&rows)
	m := make(map[string]time.Time, len(rows))
	for _, r := range rows {
		m[r.Code] = r.UnlockedAt
	}
	return m
}

// sameDay reports whether two times fall on the same calendar day (in their location).
func sameDay(a, b time.Time) bool {
	ay, am, ad := a.Date()
	by, bm, bd := b.Date()
	return ay == by && am == bm && ad == bd
}

// QuestionHistory returns the user's previous attempts for a question (for self-comparison).
func (s *Server) QuestionHistory(c *gin.Context) {
	u, ok := s.currentUser(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}
	qid := c.Param("id")
	var atts []models.Attempt
	s.DB.Where("user_id = ? AND question_id = ?", u.ID, qid).
		Order("created_at desc").Limit(20).Find(&atts)
	out := make([]gin.H, 0, len(atts))
	for _, a := range atts {
		out = append(out, gin.H{
			"userAnswer": a.UserAnswer,
			"selfRating": a.SelfRating,
			"correct":    a.Correct,
			"xpGained":   a.XPGained,
			"at":         a.CreatedAt,
		})
	}
	c.JSON(http.StatusOK, out)
}

func (s *Server) Progress(c *gin.Context) {
	u, ok := s.currentUser(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}
	stats := s.buildStats(u)
	pct, xpToNext := s.Engine.LevelProgress(u.XP)

	// by direction
	var dirs []models.Direction
	s.DB.Order("order_index asc").Find(&dirs)
	byDir := make([]gin.H, 0, len(dirs))
	for _, d := range dirs {
		var total, answered, mastered int64
		s.DB.Model(&models.Question{}).Where("direction_slug = ?", d.Slug).Count(&total)
		s.DB.Model(&models.UserQuestion{}).Where("user_id = ? AND direction_slug = ?", u.ID, d.Slug).Count(&answered)
		s.DB.Model(&models.UserQuestion{}).Where("user_id = ? AND direction_slug = ? AND mastered = ?", u.ID, d.Slug, true).Count(&mastered)
		p := 0.0
		if total > 0 {
			p = float64(answered) / float64(total) * 100
		}
		byDir = append(byDir, gin.H{
			"slug":           d.Slug,
			"title":          d.Title,
			"answeredCount":  answered,
			"masteredCount":  mastered,
			"totalQuestions": total,
			"progressPct":    math.Round(p),
		})
	}

	// recent activity: last 30 days
	type actRow struct {
		Date  string
		XP    int
		Count int
	}
	var rows []actRow
	since := time.Now().UTC().AddDate(0, 0, -30)
	s.DB.Model(&models.Attempt{}).
		Select("to_char(created_at, 'YYYY-MM-DD') as date, sum(xp_gained) as xp, count(*) as count").
		Where("user_id = ? AND created_at >= ?", u.ID, since).
		Group("date").Order("date asc").Scan(&rows)
	activity := make([]gin.H, 0, len(rows))
	for _, r := range rows {
		activity = append(activity, gin.H{"date": r.Date, "xp": r.XP, "count": r.Count})
	}

	unlocked := s.unlockedMap(u.ID)
	achievements := s.Engine.EvaluateAll(stats, unlocked)

	c.JSON(http.StatusOK, gin.H{
		"totalXp":          u.XP,
		"level":            u.Level,
		"levelTitle":       s.Engine.TitleForLevel(u.Level),
		"levelProgressPct": math.Round(pct),
		"xpToNext":         xpToNext,
		"streakCount":      u.StreakCount,
		"longestStreak":    u.LongestStreak,
		"byDirection":      byDir,
		"achievements":     achievements,
		"recentActivity":   activity,
	})
}

func (s *Server) Achievements(c *gin.Context) {
	u, ok := s.currentUser(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}
	stats := s.buildStats(u)
	unlocked := s.unlockedMap(u.ID)
	c.JSON(http.StatusOK, s.Engine.EvaluateAll(stats, unlocked))
}

func (s *Server) Leaderboard(c *gin.Context) {
	var users []models.User
	s.DB.Where("active = ?", true).Order("xp desc").Limit(20).Find(&users)
	out := make([]gin.H, 0, len(users))
	for i, u := range users {
		out = append(out, gin.H{
			"rank":        i + 1,
			"displayName": u.DisplayName,
			"xp":          u.XP,
			"level":       u.Level,
		})
	}
	c.JSON(http.StatusOK, out)
}
