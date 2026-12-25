package contract_test

import (
	"strings"
	"testing"

	"go-backend/internal/auth"
)

func TestInboundBlockCNSourceContract(t *testing.T) {
	secret := "contract-source-filter"
	router, r := setupContractRouter(t, secret)
	admin, _ := auth.GenerateToken(1, "admin_user", 0, secret)
	nodeID := seedKernelNode(t, r, "source-filter")
	kernelContractPost(t, router, admin, "/api/v1/kernel/install", `{"nodeId":`+jsonInt64(nodeID)+`,"kernelType":"xray","version":"latest"}`)
	base := `"name":"source-filter","protocol":"shadowsocks","listen":"::","port":8388`
	out := kernelContractPost(t, router, admin, "/api/v1/inbound/create", `{"nodeId":`+jsonInt64(nodeID)+`,"kernelType":"xray",`+base+`}`)
	if out.Code != 0 {
		t.Fatalf("create: %v", out.Msg)
	}
	id := mustQueryInt64(t, r, `SELECT id FROM node_inbound WHERE name = 'source-filter'`)
	check := func(want string) {
		t.Helper()
		res := kernelContractPost(t, router, admin, "/api/v1/inbound/list", `{}`)
		if res.Code != 0 || !strings.Contains(mustJSON(t, res.Data), `"blockCnSource":`+want) {
			t.Fatalf("expected %s", want)
		}
	}
	check("false")
	edit := func(suffix string, want string) {
		t.Helper()
		res := kernelContractPost(t, router, admin, "/api/v1/inbound/update", `{"id":`+jsonInt64(id)+`,`+base+suffix+`}`)
		if res.Code != 0 {
			t.Fatalf("edit failed: %v", res.Msg)
		}
		check(want)
	}
	edit(`,"blockCnSource":true`, "true")
	edit("", "true")
	edit(`,"blockCnSource":false`, "false")
}
