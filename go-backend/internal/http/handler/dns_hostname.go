package handler

import (
	"net/netip"
	"regexp"
	"strings"
)

var dnsHostnameLabel = regexp.MustCompile(`^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$`)

func validDNSHostname(domain string) bool {
	if len(domain) > 253 || !strings.Contains(domain, ".") {
		return false
	}
	if _, err := netip.ParseAddr(domain); err == nil {
		return false
	}
	for _, label := range strings.Split(domain, ".") {
		if !dnsHostnameLabel.MatchString(label) {
			return false
		}
	}
	return true
}
