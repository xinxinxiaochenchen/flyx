package kernel

import (
	"encoding/json"
	"reflect"
	"testing"
)

func TestBlockCNSourceIsolation(t *testing.T) {
	for _, typ := range []string{TypeXray, TypeSingbox} {
		t.Run(typ, func(t *testing.T) {
			in := Inbound{ID: 2, Port: 8388, Protocol: ProtocolShadowsocks, Settings: Settings{Method: "aes-128-gcm", Password: "example"}}
			other := in
			other.ID, other.Port = 1, 8389
			cfg := renderJSON(t, typ, []Inbound{in, other})
			routeKey := "routing"
			if typ == TypeSingbox {
				routeKey = "route"
			}
			if cfg[routeKey] != nil {
				t.Fatalf("default changed: %v", cfg[routeKey])
			}
			in.BlockCNSource = true
			cfg = renderJSON(t, typ, []Inbound{in, other})
			route := cfg[routeKey].(obj)
			rules := route["rules"].([]interface{})
			want := obj{"type": "field", "inboundTag": []interface{}{"in-2"}, "source": []interface{}{"geoip:cn"}, "outboundTag": "block"}
			if typ == TypeSingbox {
				want = obj{"inbound": []interface{}{"in-2"}, "rule_set": []interface{}{"geoip-cn"}, "rule_set_ip_cidr_match_source": true, "action": "reject"}
				if sets := route["rule_set"].([]interface{}); len(sets) != 1 || sets[0].(obj)["tag"] != "geoip-cn" {
					t.Fatalf("missing CN set: %v", sets)
				}
			}
			if len(rules) != 1 || !reflect.DeepEqual(rules[0], want) {
				t.Fatalf("expected scoped source filter, got %v", rules)
			}
			routed := splitInbound()
			routed.ID = 2
			routed.BlockCNSource = true
			routed.OutboundIPStrategy = OutboundPreferIPv4
			routed.Via = &Endpoint{}
			cfg = renderJSON(t, typ, []Inbound{routed})
			route = cfg[routeKey].(obj)
			rules = route["rules"].([]interface{})
			if typ == TypeSingbox {
				if len(route["rule_set"].([]interface{})) != 5 {
					t.Fatal("duplicate CN rule set")
				}
				if rules[0].(obj)["action"] == "sniff" {
					rules = rules[1:]
				}
			}
			if !reflect.DeepEqual(rules[0], want) {
				t.Fatalf("source filter must precede routing: %v", rules)
			}
			for _, extra := range []string{`{"tag":"custom"}`, `{"detour":"other"}`} {
				in.Extra = json.RawMessage(extra)
				if _, err := Render(typ, []Inbound{in}); err == nil {
					t.Fatal("accepted conflicting extra")
				}
			}
		})
	}
}

func TestBlockCNSourceUnsupported(t *testing.T) {
	for _, typ := range []string{TypeMieru, TypeSnell, TypeSingbox, TypeXray} {
		in := Inbound{BlockCNSource: true, Protocol: ProtocolWireGuard}
		if typ == TypeMieru || typ == TypeSnell {
			in.Protocol = typ
		}
		if _, err := Render(typ, []Inbound{in}); err == nil {
			t.Fatalf("unsupported filter accepted for %s", typ)
		}
	}
}
