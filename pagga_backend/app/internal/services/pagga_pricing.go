package services

import "pagga_backend/app/internal/models"

// Pagga wholesale rates in cents.
// Update these when Pagga changes their wholesale pricing sheet.

// Individual service prices (cents).
const (
	PaggaPriceRegisteredAgentCents = 6500  // $65/entity/state/year
	PaggaPriceFormationCents       = 7500  // $75 + state fees
	PaggaPriceAnnualReportCents    = 7500  // $75 + state fees
	PaggaPriceAmendmentCents       = 7500  // $75 + state fees
	PaggaPriceEINWithSSNCents      = 2500  // $25
	PaggaPriceEINWithoutSSNCents   = 10000 // $100
	PaggaPriceChangeOfRACents      = 0     // state fees only
	PaggaPriceResignationCents     = 2500  // $25 + state fees
	PaggaPriceGoodStandingCents    = 5000  // $50 + state fees
	PaggaPriceMailForwardingCents  = 2000  // $20/month
)

// Bundle prices (cents).
const (
	PaggaBundleFormationWithSSNCents    = 7900  // $79 + state fees  (Formation + EIN w/ SSN + 1yr RA)
	PaggaBundleFormationWithoutSSNCents = 17900 // $179 + state fees (Formation + EIN w/o SSN + 1yr RA)
)

// PaggaStateFees maps jurisdiction → filing type → state fee in cents.
var PaggaStateFees = map[string]map[string]int{
	"DE": {
		"formation":    11000, // $110
		"annual_report": 30000, // $300 franchise tax minimum
		"amendment":    11500, // $115
		"good_standing": 5000,  // $50
		"resignation":  0,
	},
	"WY": {
		"formation":    10000, // $100
		"annual_report": 6000,  // $60
		"amendment":    6000,  // $60
		"good_standing": 0,
		"resignation":  0,
	},
}

// CalculatePaggaOrderPrice returns wholesale and state fees for a given order.
func CalculatePaggaOrderPrice(orderType models.PaggaOrderType, jurisdiction string, hasSSN bool) (wholesaleCents, stateFeeCents int) {
	switch orderType {
	case models.PaggaOrderTypeFormationBundle:
		if hasSSN {
			wholesaleCents = PaggaBundleFormationWithSSNCents
		} else {
			wholesaleCents = PaggaBundleFormationWithoutSSNCents
		}
		if fees, ok := PaggaStateFees[jurisdiction]; ok {
			stateFeeCents = fees["formation"]
		}
	case models.PaggaOrderTypeFormation:
		wholesaleCents = PaggaPriceFormationCents
		if fees, ok := PaggaStateFees[jurisdiction]; ok {
			stateFeeCents = fees["formation"]
		}
	case models.PaggaOrderTypeRegisteredAgent:
		wholesaleCents = PaggaPriceRegisteredAgentCents
	case models.PaggaOrderTypeEIN:
		if hasSSN {
			wholesaleCents = PaggaPriceEINWithSSNCents
		} else {
			wholesaleCents = PaggaPriceEINWithoutSSNCents
		}
	case models.PaggaOrderTypeAnnualReport:
		wholesaleCents = PaggaPriceAnnualReportCents
		if fees, ok := PaggaStateFees[jurisdiction]; ok {
			stateFeeCents = fees["annual_report"]
		}
	case models.PaggaOrderTypeAmendment:
		wholesaleCents = PaggaPriceAmendmentCents
		if fees, ok := PaggaStateFees[jurisdiction]; ok {
			stateFeeCents = fees["amendment"]
		}
	case models.PaggaOrderTypeChangeOfRA:
		wholesaleCents = PaggaPriceChangeOfRACents
	case models.PaggaOrderTypeResignation:
		wholesaleCents = PaggaPriceResignationCents
		if fees, ok := PaggaStateFees[jurisdiction]; ok {
			stateFeeCents = fees["resignation"]
		}
	case models.PaggaOrderTypeGoodStanding:
		wholesaleCents = PaggaPriceGoodStandingCents
		if fees, ok := PaggaStateFees[jurisdiction]; ok {
			stateFeeCents = fees["good_standing"]
		}
	case models.PaggaOrderTypeMailForwarding:
		wholesaleCents = PaggaPriceMailForwardingCents
	}
	return
}
