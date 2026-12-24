// Package meter defines the numeric identities shared by subscription
// credentials, socket marks and cumulative traffic counters.
package meter

// Unconfigured lines keep the original subscription ID and 0x4656 marks.
// A configured line uses a positive 31-bit mark: 01/11 (bits 30..29)
// for direct/relay, 13 bits for the line, 16 for the subscription.
const MaxLineID = 0x1fff

func Line(id int64, relay bool) int64 {
	if id <= 0 || id > MaxLineID {
		return 0
	}
	key := 0x2000 | id
	if relay {
		key |= 0x4000
	}
	return key
}

func Split(id int64) (sub, line int64) {
	key := id >> 16
	if key > 0 && key <= 0x7fff && key&0x2000 != 0 && key&MaxLineID != 0 && id&0xffff != 0 {
		return id & 0xffff, key
	}
	return id, 0
}
