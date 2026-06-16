package handlers

import (
	"time"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"

	"trainer/internal/auth"
	"trainer/internal/config"
	"trainer/internal/gamification"
	"trainer/internal/models"
)

// Server bundles dependencies for HTTP handlers.
type Server struct {
	DB     *gorm.DB
	Auth   *auth.Service
	Engine *gamification.Engine
	Cfg    *config.Config
}

func NewServer(db *gorm.DB, a *auth.Service, e *gamification.Engine, cfg *config.Config) *Server {
	return &Server{DB: db, Auth: a, Engine: e, Cfg: cfg}
}

// Router builds the gin engine with all routes registered.
func (s *Server) Router() *gin.Engine {
	r := gin.New()
	r.Use(gin.Logger(), gin.Recovery())

	corsCfg := cors.DefaultConfig()
	if s.Cfg.CORSOrigins == "*" {
		corsCfg.AllowAllOrigins = true
	} else {
		corsCfg.AllowOrigins = []string{s.Cfg.CORSOrigins}
	}
	corsCfg.AllowHeaders = []string{"Origin", "Content-Type", "Authorization"}
	corsCfg.AllowMethods = []string{"GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"}
	r.Use(cors.New(corsCfg))

	api := r.Group("/api")
	api.GET("/health", func(c *gin.Context) { c.JSON(200, gin.H{"status": "ok"}) })

	api.POST("/auth/register", s.Register)
	api.POST("/auth/login", s.Login)
	api.POST("/auth/refresh", s.Refresh)
	api.GET("/auth/oauth/:provider", s.OAuthStart)
	api.GET("/auth/oauth/:provider/callback", s.OAuthCallback)

	authed := api.Group("", s.Auth.RequireAuth())
	authed.GET("/auth/me", s.Me)
	authed.GET("/directions", s.ListDirections)
	authed.GET("/directions/:slug/questions", s.ListQuestions)
	authed.GET("/questions/:id", s.GetQuestion)
	authed.GET("/questions/:id/history", s.QuestionHistory)
	authed.POST("/attempts", s.SubmitAttempt)
	authed.GET("/me/progress", s.Progress)
	authed.GET("/me/achievements", s.Achievements)
	authed.GET("/leaderboard", s.Leaderboard)

	admin := authed.Group("/admin", s.Auth.RequireAdmin())
	admin.GET("/users", s.AdminUsers)
	admin.PATCH("/users/:id", s.AdminPatchUser)
	admin.GET("/stats", s.AdminStats)
	admin.GET("/questions", s.AdminListQuestions)
	admin.POST("/questions", s.AdminCreateQuestion)
	admin.PUT("/questions/:id", s.AdminUpdateQuestion)
	admin.DELETE("/questions/:id", s.AdminDeleteQuestion)

	return r
}

// userJSON shapes a user for API responses (matches frontend User type).
func (s *Server) userJSON(u *models.User) gin.H {
	return gin.H{
		"id":          u.ID,
		"email":       u.Email,
		"displayName": u.DisplayName,
		"role":        u.Role,
		"xp":          u.XP,
		"level":       u.Level,
		"levelTitle":  s.Engine.TitleForLevel(u.Level),
		"streakCount": u.StreakCount,
		"createdAt":   u.CreatedAt,
	}
}

// buildStats aggregates a user's data for badge evaluation and progress views.
func (s *Server) buildStats(u *models.User) gamification.Stats {
	var answersTotal int64
	s.DB.Model(&models.Attempt{}).Where("user_id = ?", u.ID).Count(&answersTotal)

	// mastered + totals per direction
	masteredByDir := map[string]int{}
	totalByDir := map[string]int{}

	type row struct {
		DirectionSlug string
		Cnt           int
	}
	var mrows []row
	s.DB.Model(&models.UserQuestion{}).
		Select("direction_slug, count(*) as cnt").
		Where("user_id = ? AND mastered = ?", u.ID, true).
		Group("direction_slug").Scan(&mrows)
	for _, r := range mrows {
		masteredByDir[r.DirectionSlug] = r.Cnt
	}

	var trows []row
	s.DB.Model(&models.Question{}).
		Select("direction_slug, count(*) as cnt").
		Group("direction_slug").Scan(&trows)
	for _, r := range trows {
		totalByDir[r.DirectionSlug] = r.Cnt
	}

	// morning / night / today counts
	var morning, night, today int64
	s.DB.Model(&models.Attempt{}).
		Where("user_id = ? AND extract(hour from created_at) < ?", u.ID, 9).Count(&morning)
	s.DB.Model(&models.Attempt{}).
		Where("user_id = ? AND extract(hour from created_at) >= ?", u.ID, 22).Count(&night)
	todayStr := time.Now().UTC().Format("2006-01-02")
	s.DB.Model(&models.Attempt{}).
		Where("user_id = ? AND to_char(created_at, 'YYYY-MM-DD') = ?", u.ID, todayStr).Count(&today)

	return gamification.Stats{
		AnswersTotal:   int(answersTotal),
		CurrentStreak:  u.StreakCount,
		LongestStreak:  u.LongestStreak,
		Level:          u.Level,
		MasteredByDir:  masteredByDir,
		TotalByDir:     totalByDir,
		MorningAnswers: int(morning),
		NightAnswers:   int(night),
		AnswersToday:   int(today),
	}
}

func (s *Server) currentUser(c *gin.Context) (*models.User, bool) {
	id := c.GetString(auth.CtxUserID)
	var u models.User
	if err := s.DB.First(&u, "id = ?", id).Error; err != nil {
		return nil, false
	}
	return &u, true
}
