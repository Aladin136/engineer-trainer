package seed

import (
	_ "embed"
	"encoding/json"
	"log"
	"strings"

	"gorm.io/gorm"

	"trainer/internal/auth"
	"trainer/internal/config"
	"trainer/internal/models"
)

//go:embed questions.json
var rawQuestions []byte

type directionSeed struct {
	Slug        string
	Title       string
	Description string
	Icon        string
	Color       string
}

var directions = []directionSeed{
	{"java", "Java", "Core, JVM, GC, concurrency, Spring", "Coffee", "amber"},
	{"go", "Go", "Runtime, goroutines, каналы, GC, stdlib", "Zap", "cyan"},
	{"architecture", "Архитектура", "System design, распределённые системы, взаимодействие сервисов", "Network", "violet"},
	{"tools", "Инструменты", "Kafka, Kubernetes, PostgreSQL, Redis, observability", "Wrench", "emerald"},
	{"algorithms", "Алгоритмы + Behavioral", "Структуры данных, алгоритмы, поведенческие вопросы", "Binary", "rose"},
	{"trends", "Тренды 2026", "Актуальные темы и форматы собеседований", "TrendingUp", "blue"},
}

// questionSeed mirrors the JSON entries in questions.json.
type questionSeed struct {
	DirectionSlug   string             `json:"directionSlug"`
	Level           string             `json:"level"`
	Type            string             `json:"type"`
	Prompt          string             `json:"prompt"`
	ReferenceAnswer string             `json:"referenceAnswer"`
	Explanation     string             `json:"explanation"`
	Options         []models.Option    `json:"options"`
	FollowUps       []models.FollowUp  `json:"followUps"`
	Tags            []string           `json:"tags"`
}

// Run executes all seeders idempotently.
func Run(db *gorm.DB, a *auth.Service, cfg *config.Config) error {
	if err := seedDirections(db); err != nil {
		return err
	}
	if err := seedAdmin(db, a, cfg); err != nil {
		return err
	}
	if err := seedQuestions(db); err != nil {
		return err
	}
	return nil
}

func seedDirections(db *gorm.DB) error {
	for i, d := range directions {
		var count int64
		db.Model(&models.Direction{}).Where("slug = ?", d.Slug).Count(&count)
		if count > 0 {
			continue
		}
		rec := models.Direction{
			Slug:        d.Slug,
			Title:       d.Title,
			Description: d.Description,
			Icon:        d.Icon,
			Color:       d.Color,
			OrderIndex:  i,
		}
		if err := db.Create(&rec).Error; err != nil {
			return err
		}
	}
	return nil
}

func seedAdmin(db *gorm.DB, a *auth.Service, cfg *config.Config) error {
	email := strings.ToLower(cfg.AdminEmail)
	var count int64
	db.Model(&models.User{}).Where("email = ?", email).Count(&count)
	if count > 0 {
		return nil
	}
	hash, err := a.HashPassword(cfg.AdminPassword)
	if err != nil {
		return err
	}
	admin := models.User{
		Email:        email,
		PasswordHash: hash,
		DisplayName:  cfg.AdminName,
		Role:         models.RoleAdmin,
		Level:        1,
		Active:       true,
	}
	if err := db.Create(&admin).Error; err != nil {
		return err
	}
	log.Printf("seeded admin user: %s", email)
	return nil
}

func seedQuestions(db *gorm.DB) error {
	var count int64
	db.Model(&models.Question{}).Count(&count)
	if count > 0 {
		return nil
	}
	var items []questionSeed
	if err := json.Unmarshal(rawQuestions, &items); err != nil {
		return err
	}
	// map slug -> direction id
	var dirs []models.Direction
	db.Find(&dirs)
	idBySlug := map[string]string{}
	for _, d := range dirs {
		idBySlug[d.Slug] = d.ID
	}
	for _, it := range items {
		q := models.Question{
			DirectionID:     idBySlug[it.DirectionSlug],
			DirectionSlug:   it.DirectionSlug,
			Level:           it.Level,
			Type:            it.Type,
			Prompt:          it.Prompt,
			ReferenceAnswer: it.ReferenceAnswer,
			Explanation:     it.Explanation,
			Options:         it.Options,
			FollowUps:       it.FollowUps,
			Tags:            it.Tags,
		}
		if q.Options == nil {
			q.Options = []models.Option{}
		}
		if q.FollowUps == nil {
			q.FollowUps = []models.FollowUp{}
		}
		if q.Tags == nil {
			q.Tags = []string{}
		}
		if err := db.Create(&q).Error; err != nil {
			return err
		}
	}
	log.Printf("seeded %d questions", len(items))
	return nil
}
