package auth

import (
	"strings"
	"testing"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/pomment/pomment/v2/common"
	"github.com/pomment/pomment/v2/config"
)

func TestValidateToken(t *testing.T) {
	previous := config.Content.Admin
	t.Cleanup(func() { config.Content.Admin = previous })
	config.Content.Admin = common.PommentConfigAdmin{
		Salt: "salt",
		User: []common.PommentConfigAdminUser{{Name: "admin"}},
	}

	valid, err := GenerateToken("admin")
	if err != nil {
		t.Fatal(err)
	}
	username, err := ValidateToken(valid)
	if err != nil || username != "admin" {
		t.Fatalf("valid token: got %q, %v", username, err)
	}

	unknownUser, err := GenerateToken("nobody")
	if err != nil {
		t.Fatal(err)
	}
	unsigned, err := jwt.NewWithClaims(jwt.SigningMethodNone, jwt.MapClaims{"username": "admin"}).
		SignedString(jwt.UnsafeAllowNoneSignatureType)
	if err != nil {
		t.Fatal(err)
	}
	otherKey, err := jwt.NewWithClaims(jwt.SigningMethodHS512, jwt.MapClaims{"username": "admin"}).
		SignedString([]byte("other"))
	if err != nil {
		t.Fatal(err)
	}
	expired, err := jwt.NewWithClaims(jwt.SigningMethodHS512, jwt.MapClaims{
		"username": "admin", "exp": time.Now().Add(-time.Minute).Unix(),
	}).SignedString([]byte("salt"))
	if err != nil {
		t.Fatal(err)
	}
	noExpiry, err := jwt.NewWithClaims(jwt.SigningMethodHS512, jwt.MapClaims{"username": "admin"}).
		SignedString([]byte("salt"))
	if err != nil {
		t.Fatal(err)
	}
	parts := strings.Split(valid, ".")

	for name, token := range map[string]string{
		"empty":            "",
		"one segment":      "x",
		"invalid header":   "!." + parts[1] + "." + parts[2],
		"invalid claims":   parts[0] + ".!." + parts[2],
		"no signature":     parts[0] + "." + parts[1] + ".",
		"wrong key":        otherKey,
		"unsigned":         unsigned,
		"unknown username": unknownUser,
		"expired":          expired,
		"no expiry":        noExpiry,
	} {
		t.Run(name, func(t *testing.T) {
			username, err := ValidateToken(token)
			if err == nil {
				t.Fatalf("accepted as %q", username)
			}
		})
	}
}
