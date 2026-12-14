/**
 * The team on the closing slide (D-021), as the founder gave it (13 Dec 2026). Names are content, not UI copy; the
 * discipline labels are translated (presentation.team.*).
 */
export const TEAM = {
  name: "TezQO",
  groups: [
    { discipline: "it", members: ["Soatmurod Xurramov", "Abdulatif Toxirjonov"] },
    { discipline: "fashion", members: ["Charos Umarova", "Tohira Abdusattorova"] },
  ],
  /**
   * Prizes two team members won before ATELIER, both as members of team FUSION (founder's request, 14 Dec 2026).
   * Evidence on the team's machine: the Central Bank of Uzbekistan's "Code Hackathon" winner certificate (FUSION,
   * Smart Banking, 1st place; undated) with the CBU Coding Hackathon certificate from the same ceremony (dated
   * 25.08.2026), and Soatmurod Xurramov's CV (UZEX AI Hackathon, Uzbek Republican Commodity Exchange, 1st place,
   * Nov 2026). Event names are proper names; the organisers are translated (presentation.team.<id>).
   */
  awards: {
    winners: ["Soatmurod", "Abdulatif"],
    items: [
      { id: "cbu", event: "CBU Code Hackathon 2026" },
      { id: "uzex", event: "UZEX AI Hackathon 2026" },
    ],
  },
} as const;
