package models

import (
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

// Role values
const (
	RoleUser  = "user"
	RoleAdmin = "admin"
)

// User of the trainer.
type User struct {
	ID            string    `gorm:"primaryKey;type:uuid" json:"id"`
	Email         string    `gorm:"uniqueIndex;not null" json:"email"`
	PasswordHash  string    `gorm:"not null" json:"-"`
	DisplayName   string    `gorm:"not null" json:"displayName"`
	Role          string    `gorm:"not null;default:user" json:"role"`
	Active        bool      `gorm:"not null;default:true" json:"active"`
	XP            int       `gorm:"not null;default:0" json:"xp"`
	Level         int       `gorm:"not null;default:1" json:"level"`
	StreakCount   int       `gorm:"not null;default:0" json:"streakCount"`
	LongestStreak int       `gorm:"not null;default:0" json:"longestStreak"`
	FreezeTokens  int       `gorm:"not null;default:0" json:"-"`
	LastActiveDay *time.Time `gorm:"type:date" json:"-"` // последний активный день (UTC), NULL = ещё не активничал
	OAuthProvider string    `json:"-"`
	OAuthSubject  string    `json:"-"`
	CreatedAt     time.Time `json:"createdAt"`
	UpdatedAt     time.Time `json:"-"`
}

func (u *User) BeforeCreate(tx *gorm.DB) error {
	if u.ID == "" {
		u.ID = uuid.NewString()
	}
	return nil
}

// Direction is a learning track (java, go, architecture, ...).
type Direction struct {
	ID          string    `gorm:"primaryKey;type:uuid" json:"id"`
	Slug        string    `gorm:"uniqueIndex;not null" json:"slug"`
	Title       string    `gorm:"not null" json:"title"`
	Description string    `json:"description"`
	Icon        string    `json:"icon"`
	Color       string    `json:"color"`
	OrderIndex  int       `json:"orderIndex"`
	CreatedAt   time.Time `json:"-"`
}

func (d *Direction) BeforeCreate(tx *gorm.DB) error {
	if d.ID == "" {
		d.ID = uuid.NewString()
	}
	return nil
}

// Option for an MCQ question.
type Option struct {
	ID      string `json:"id"`
	Text    string `json:"text"`
	Correct bool   `json:"correct"`
}

// FollowUp is a deeper question with its own reference answer.
type FollowUp struct {
	Question string `json:"question"`
	Answer   string `json:"answer"`
}

// Question belonging to a direction.
type Question struct {
	ID              string     `gorm:"primaryKey;type:uuid" json:"id"`
	DirectionID     string     `gorm:"type:uuid;index" json:"-"`
	DirectionSlug   string     `gorm:"index" json:"directionSlug"`
	Level           string     `gorm:"not null;default:senior" json:"level"` // senior|architect
	Type            string     `gorm:"not null;default:self" json:"type"`    // self|mcq
	Prompt          string     `gorm:"type:text;not null" json:"prompt"`
	ReferenceAnswer string     `gorm:"type:text" json:"referenceAnswer"`
	Explanation     string     `gorm:"type:text" json:"explanation"` // развёрнутый разбор темы с примерами
	Options         []Option   `gorm:"serializer:json" json:"options"`
	FollowUps       []FollowUp `gorm:"serializer:json" json:"followUps"`
	Tags            []string   `gorm:"serializer:json" json:"tags"`
	CreatedAt       time.Time  `json:"-"`
	UpdatedAt       time.Time  `json:"-"`
}

func (q *Question) BeforeCreate(tx *gorm.DB) error {
	if q.ID == "" {
		q.ID = uuid.NewString()
	}
	return nil
}

// Attempt records a single answer.
type Attempt struct {
	ID               string    `gorm:"primaryKey;type:uuid" json:"id"`
	UserID           string    `gorm:"type:uuid;index" json:"userId"`
	QuestionID       string    `gorm:"type:uuid;index" json:"questionId"`
	DirectionSlug    string    `gorm:"index" json:"directionSlug"`
	Correct          bool      `json:"correct"`
	SelfRating       string    `json:"selfRating"`
	UserAnswer       string    `gorm:"type:text" json:"userAnswer"`
	SelectedOptionID string    `json:"selectedOptionId"`
	XPGained         int       `json:"xpGained"`
	CreatedAt        time.Time `gorm:"index" json:"at"`
}

func (a *Attempt) BeforeCreate(tx *gorm.DB) error {
	if a.ID == "" {
		a.ID = uuid.NewString()
	}
	return nil
}

// UserQuestion tracks spaced-repetition state per user+question.
type UserQuestion struct {
	UserID          string    `gorm:"primaryKey;type:uuid" json:"userId"`
	QuestionID      string    `gorm:"primaryKey;type:uuid" json:"questionId"`
	DirectionSlug   string    `gorm:"index" json:"directionSlug"`
	IntervalDays    float64   `json:"intervalDays"`
	ConsecutiveGood int       `json:"consecutiveGood"`
	Mastered        bool      `gorm:"index" json:"mastered"`
	LastRating      string    `json:"lastRating"`
	Attempts        int       `json:"attempts"`
	NextReviewAt    time.Time `gorm:"index" json:"nextReviewAt"`
	UpdatedAt       time.Time `json:"updatedAt"`
}

// UserAchievement records an unlocked badge.
type UserAchievement struct {
	UserID     string    `gorm:"primaryKey;type:uuid" json:"userId"`
	Code       string    `gorm:"primaryKey" json:"code"`
	UnlockedAt time.Time `json:"unlockedAt"`
}
