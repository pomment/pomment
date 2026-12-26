package auth

import (
	"errors"
	"fmt"
	"github.com/golang-jwt/jwt/v5"
	"github.com/pomment/pomment/v2/common"
	"github.com/pomment/pomment/v2/config"
	"golang.org/x/crypto/bcrypt"
	"time"
)

// TokenTTL 管理员 token 的有效期
const TokenTTL = 24 * time.Hour

// CookieName 浏览器登录时保存 token 的 Cookie
const CookieName = "pomment_admin_token"

func FindUserByName(username interface{}) (*common.PommentConfigAdminUser, error) {
	var user *common.PommentConfigAdminUser

	// 查询用户是否存在
	for _, e := range config.Content.Admin.User {
		if e.Name == username {
			user = &e
			break
		}
	}
	if user == nil {
		return nil, errors.New("unknown user")
	}
	return user, nil
}
func CheckPassword(username string, password string) error {
	user, err := FindUserByName(username)
	if err != nil {
		return err
	}

	// 校验密码
	hash := &user.Password
	err = bcrypt.CompareHashAndPassword([]byte(*hash), []byte(password))
	return err
}

func GenerateToken(username string) (token string, err error) {
	now := time.Now()
	tokenObj := jwt.NewWithClaims(jwt.SigningMethodHS512, jwt.MapClaims{
		"username": username,
		"logged":   "true",
		"time":     now.Unix(),
		"exp":      now.Add(TokenTTL).Unix(),
	})

	token, err = tokenObj.SignedString([]byte(config.Content.Admin.Salt))
	return token, err
}

func ValidateToken(token string) (username string, err error) {
	tokenObj, err := jwt.Parse(token, func(token *jwt.Token) (interface{}, error) {
		// Don't forget to validate the alg is what you expect:
		if _, ok := token.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, fmt.Errorf("unexpected signing method: %v", token.Header["alg"])
		}

		// hmacSampleSecret is a []byte containing your secret, e.g. []byte("my_secret_key")
		return []byte(config.Content.Admin.Salt), nil
	}, jwt.WithExpirationRequired())
	if err != nil {
		return "", err
	}

	claims := tokenObj.Claims.(jwt.MapClaims)
	_, err = FindUserByName(claims["username"])
	if err != nil {
		return "", err
	}

	return fmt.Sprintf("%s", claims["username"]), nil
}
