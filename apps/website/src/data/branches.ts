export interface BranchInfo {
  id: string;
  name: string;
  code: string;
  region: string;
  zone: string;
  status: "Active Distribution Hub" | "Expansion Ready";
  headline: string;
  description: string;
  channels: string[];
  capabilities: string[];
  storageType: string;
  isInitialBranch: boolean;
}

export const BRANCHES_DATA: BranchInfo[] = [
  {
    id: "bale-robe",
    name: "Bale Robe Branch",
    code: "OCCD-BR",
    region: "Oromia Regional State",
    zone: "Bale Zone",
    status: "Active Distribution Hub",
    headline: "Central Regional Distribution Center & Fleet Depot",
    description:
      "Serving as the primary commercial hub in the Bale Highlands, our Bale Robe facility operates warehouse dispatch, vehicle sales routes, and direct counter purchasing for retailers, hotels, and cafes across Robe and surrounding areas.",
    channels: [
      "Vehicle Direct-Store Delivery (DSD)",
      "Branch Warehouse Counter Sales",
      "RGB Empty Bottle Exchange",
    ],
    capabilities: [
      "High-capacity palletized crate warehouse",
      "Dedicated multi-vehicle fleet loading bays",
      "End-of-day driver stock & cash reconciliation depot",
      "Immediate stock availability for top SKUs",
    ],
    storageType: "Full Palletized Warehouse & Vehicle Staging Yard",
    isInitialBranch: true,
  },
  {
    id: "ginir",
    name: "Ginir Branch",
    code: "OCCD-GN",
    region: "Oromia Regional State",
    zone: "East Bale Zone",
    status: "Active Distribution Hub",
    headline: "Eastern Corridor Strategic Distribution Hub",
    description:
      "Strategically positioned to anchor distribution through East Bale, our Ginir warehouse facility guarantees seamless beverage replenishment for retailers, grocers, and commercial partners across the Ginir economic corridor.",
    channels: [
      "Mobile Vehicle Sales Routes",
      "Branch Walk-in Counter Sales",
      "Returnable Bottle Deposit Management",
    ],
    capabilities: [
      "Regional crate inventory storage depot",
      "Fast-turnaround loading for mobile sales teams",
      "Direct retailer counter service & bulk order processing",
      "Verified cold-chain & bottle integrity safeguards",
    ],
    storageType: "Regional Warehouse Hub & Direct Sales Counter",
    isInitialBranch: true,
  },
];

export const NETWORK_HIGHLIGHTS = [
  {
    title: "High-Frequency Fleet Routes",
    description:
      "Scheduled daily vehicle delivery routes ensuring neighborhood kiosks and supermarkets never experience stockouts.",
    icon: "Truck",
  },
  {
    title: "Secure Warehouse Standards",
    description:
      "Systematic crate stacking, batch verification, and strict glass bottle return management protocols.",
    icon: "Warehouse",
  },
  {
    title: "Seamless Expansion Readiness",
    description:
      "Configurable multi-branch operational architecture built to scale effortlessly to new zones and cities.",
    icon: "Globe2",
  },
];
