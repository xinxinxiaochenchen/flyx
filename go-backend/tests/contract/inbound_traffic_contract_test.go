package contract_test

import (
	"strings"
	"testing"

	"go-backend/internal/auth"
)

func TestInboundTrafficPlanContract(t *testing.T) {
	secret := "contract-traffic-plan"
	router, r := setupContractRouter(t, secret)
	admin, _ := auth.GenerateToken(1, "admin_user", 0, secret)
	nodeID := seedKernelNode(t, r, "quota")
	kernelContractPost(t, router, admin, "/api/v1/kernel/install", `{"nodeId":`+jsonInt64(nodeID)+`,"kernelType":"xray","version":"latest"}`)
	base := `"name":"quota","protocol":"shadowsocks","listen":"::","port":8388`
	res := kernelContractPost(t, router, admin, "/api/v1/inbound/create", `{"nodeId":`+jsonInt64(nodeID)+`,"kernelType":"xray",`+base+`,"trafficPlan":{"limitBytes":500,"monthlyDay":31}}`)
	if res.Code != 0 {
		t.Fatal(res.Msg)
	}
	id := mustQueryInt64(t, r, "SELECT id FROM node_inbound WHERE name = 'quota'")
	edit := func(extra string, ok bool) {
		t.Helper()
		out := kernelContractPost(t, router, admin, "/api/v1/inbound/update", `{"id":`+jsonInt64(id)+`,`+base+extra+`}`)
		if (out.Code == 0) != ok {
			t.Fatalf("edit %s: %v", extra, out.Msg)
		}
	}
	check := func(contains ...string) {
		t.Helper()
		list := kernelContractPost(t, router, admin, "/api/v1/inbound/list", `{}`)
		for _, field := range contains {
			if !strings.Contains(mustJSON(t, list.Data), field) {
				t.Fatal("missing " + field)
			}
		}
	}
	edit("", true)
	edit(`,"trafficPlan":{"limitBytes":-10}`, false)
	check(`"limitBytes":500`, `"monthlyDay":31`, `"overQuota":false`, `"day":`, `"week":`, `"month":`, `"total":`)
	edit(`,"trafficPlan":{"limitBytes":100,"resetDate":"2099-03-01"}`, true)
	check(`"limitBytes":100`, `"monthlyDay":0`, `"nextResetDate":"2099-03-01"`)
	edit(`,"trafficPlan":{}`, true)
	check(`"limitBytes":0`, `"nextResetDate":""`)
}
