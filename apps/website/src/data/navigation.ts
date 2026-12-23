export interface NavLink {
  label: string;
  href: string;
  badge?: string;
}

export const NAV_LINKS: NavLink[] = [
  { label: "Home", href: "/" },
  { label: "About Us", href: "/about" },
  { label: "Products", href: "/products" },
  { label: "Operations & System", href: "/operations" },
  { label: "Branch Network", href: "/branches" },
  { label: "Contact Us", href: "/contact" },
];

export const COMPANY_CONTACT_INFO = {
  name: "Mustefa Usman OCCD",
  tagline:
    "Soft Drinks Distribution, Inventory & Mobile Sales Management System",
  locations: [
    {
      name: "Bale Robe Mega Depot",
      region: "Commercial Corridor, Bale Robe, Oromia, Ethiopia",
    },
    {
      name: "Ginir Central Depot",
      region: "Depot Complex, Ginir, East Bale Zone, Ethiopia",
    },
  ],
  workingHours: "Monday – Saturday: 7:30 AM – 6:00 PM",
  distributionModel:
    "Vehicle Mobile Delivery (DSD) & Branch Warehouse Counter Sales",
  systemPlatform: "Hundaf Digital Solution Multi-Branch Platform",
};
