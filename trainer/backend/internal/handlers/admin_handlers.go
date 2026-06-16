package handlers

import (
	"net/http"
	"time"

	"github.com/gin-gonic/gin"

	"trainer/internal/models"
)

func adminUserJSON(u *models.User) gin.H {
	return gin.H{
		"id":          u.ID,
		"email":       u.Email,
		"displayName": u.DisplayName,
		"role":        u.Role,
		"xp":          u.XP,
		"level":       u.Level,
		"active":      u.Active,
		"createdAt":   u.CreatedAt,
	}
}

func (s *Server) AdminUsers(c *gin.Context) {
	var users []models.User
	s.DB.Order("created_at asc").Find(&users)
	out := make([]gin.H, 0, len(users))
	for i := range users {
		out = append(out, adminUserJSON(&users[i]))
	}
	c.JSON(http.StatusOK, out)
}

type patchUserReq struct {
	Role   *string `json:"role"`
	Active *bool   `json:"active"`
}

func (s *Server) AdminPatchUser(c *gin.Context) {
	id := c.Param("id")
	var u models.User
	if err := s.DB.First(&u, "id = ?", id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "user not found"})
		return
	}
	var req patchUserReq
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if req.Role != nil && (*req.Role == models.RoleUser || *req.Role == models.RoleAdmin) {
		u.Role = *req.Role
	}
	if req.Active != nil {
		u.Active = *req.Active
	}
	s.DB.Save(&u)
	c.JSON(http.StatusOK, adminUserJSON(&u))
}

func (s *Server) AdminStats(c *gin.Context) {
	var totalUsers, totalQuestions, totalAttempts, activeToday int64
	s.DB.Model(&models.User{}).Count(&totalUsers)
	s.DB.Model(&models.Question{}).Count(&totalQuestions)
	s.DB.Model(&models.Attempt{}).Count(&totalAttempts)
	today := time.Now().UTC().Format("2006-01-02")
	s.DB.Model(&models.Attempt{}).
		Distinct("user_id").
		Where("to_char(created_at, 'YYYY-MM-DD') = ?", today).Count(&activeToday)

	c.JSON(http.StatusOK, gin.H{
		"totalUsers":     totalUsers,
		"activeToday":    activeToday,
		"totalQuestions": totalQuestions,
		"totalAttempts":  totalAttempts,
	})
}

func (s *Server) AdminListQuestions(c *gin.Context) {
	var qs []models.Question
	s.DB.Order("direction_slug asc, level asc").Find(&qs)
	c.JSON(http.StatusOK, qs)
}

func (s *Server) resolveDirectionID(slug string) string {
	var d models.Direction
	if err := s.DB.First(&d, "slug = ?", slug).Error; err != nil {
		return ""
	}
	return d.ID
}

func (s *Server) AdminCreateQuestion(c *gin.Context) {
	var q models.Question
	if err := c.ShouldBindJSON(&q); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	q.ID = ""
	q.DirectionID = s.resolveDirectionID(q.DirectionSlug)
	if q.DirectionID == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "unknown directionSlug"})
		return
	}
	if err := s.DB.Create(&q).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not create"})
		return
	}
	c.JSON(http.StatusOK, q)
}

func (s *Server) AdminUpdateQuestion(c *gin.Context) {
	id := c.Param("id")
	var existing models.Question
	if err := s.DB.First(&existing, "id = ?", id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "question not found"})
		return
	}
	var in models.Question
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	existing.Level = in.Level
	existing.Type = in.Type
	existing.Prompt = in.Prompt
	existing.ReferenceAnswer = in.ReferenceAnswer
	existing.Explanation = in.Explanation
	existing.Options = in.Options
	existing.FollowUps = in.FollowUps
	existing.Tags = in.Tags
	if in.DirectionSlug != "" && in.DirectionSlug != existing.DirectionSlug {
		existing.DirectionSlug = in.DirectionSlug
		existing.DirectionID = s.resolveDirectionID(in.DirectionSlug)
	}
	s.DB.Save(&existing)
	c.JSON(http.StatusOK, existing)
}

func (s *Server) AdminDeleteQuestion(c *gin.Context) {
	id := c.Param("id")
	s.DB.Delete(&models.Question{}, "id = ?", id)
	c.Status(http.StatusNoContent)
}
