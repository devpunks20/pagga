package services

import (
	"errors"
	"fmt"
	"time"

	"pagga_backend/app/internal/config"

	"github.com/golang-jwt/jwt/v5"
)

// TokenPair holds access and refresh tokens.
type TokenPair struct {
	AccessToken  string `json:"access_token"`
	RefreshToken string `json:"refresh_token"`
}

// JWTService encapsulates JWT generation/validation logic.
type JWTService struct {
	secret          []byte
	accessTokenTTL  time.Duration
	refreshTokenTTL time.Duration
}

// NewJWTService constructs JWTService from config.
func NewJWTService(cfg *config.Config) *JWTService {
	return &JWTService{
		secret:          []byte(cfg.AppConfig.JWTToken.JwtSecret),
		accessTokenTTL:  time.Duration(cfg.AppConfig.JWTToken.JwtAccessTokenTTL) * time.Minute,
		refreshTokenTTL: time.Duration(cfg.AppConfig.JWTToken.JwtRefreshTokenTTL) * time.Minute,
	}
}

// GenerateTokenPair creates access and refresh tokens for given user ID.
func (s *JWTService) GenerateTokenPair(userID string) (TokenPair, error) {
	now := time.Now().UTC()

	accessClaims := jwt.MapClaims{
		"user_id": userID,
		"exp":     now.Add(s.accessTokenTTL).Unix(),
		"iat":     now.Unix(),
	}
	refreshClaims := jwt.MapClaims{
		"user_id":    userID,
		"exp":        now.Add(s.refreshTokenTTL).Unix(),
		"iat":        now.Unix(),
		"token_type": "refresh",
	}

	accessToken := jwt.NewWithClaims(jwt.SigningMethodHS256, accessClaims)
	refreshToken := jwt.NewWithClaims(jwt.SigningMethodHS256, refreshClaims)

	accessStr, err := accessToken.SignedString(s.secret)
	if err != nil {
		return TokenPair{}, err
	}
	refreshStr, err := refreshToken.SignedString(s.secret)
	if err != nil {
		return TokenPair{}, err
	}

	return TokenPair{
		AccessToken:  accessStr,
		RefreshToken: refreshStr,
	}, nil
}

// ValidateRefreshToken parses and validates a refresh token, returns claims on success.
func (s *JWTService) ValidateRefreshToken(tokenString string) (jwt.MapClaims, error) {
	token, err := jwt.Parse(tokenString, func(token *jwt.Token) (interface{}, error) {
		if _, ok := token.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, fmt.Errorf("unexpected signing method: %v", token.Header["alg"])
		}
		return s.secret, nil
	})
	if err != nil {
		return nil, err
	}

	claims, ok := token.Claims.(jwt.MapClaims)
	if !ok || !token.Valid {
		return nil, errors.New("invalid token")
	}

	tokenType, ok := claims["token_type"].(string)
	if !ok || tokenType != "refresh" {
		if typ, ok := claims["typ"].(string); ok && typ == "refresh" {
			return claims, nil
		}
		return nil, errors.New("invalid token type")
	}

	return claims, nil
}
