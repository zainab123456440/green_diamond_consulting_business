// Static pillar definitions, taken from the role job descriptions. No backend needed.
import type { RoleId } from "./executive";

export type PillarInfo = {
  title: string;
  owner: string;
  definition: string;
  color: string;
  duties: string[];
  deliverables: string[];
  kpis: string[];
  escalation: string[];
  rhythm: string[][];
};

export const PILLARS: Record<RoleId, PillarInfo> = {
  "leadership": {
    "title": "CEO Advisor",
    "owner": "CEO",
    "definition": "The pillar that decides where the company is going. It turns goals into a short list of priorities and checks whether the business is ready to grow before anyone commits to it.",
    "color": "#b7791f",
    "duties": [
      "Review objectives, growth priorities and blockers",
      "Prepare CEO decision briefs and sequence proposed investments",
      "Reconcile conflicting recommendations with financial, capacity and risk evidence"
    ],
    "deliverables": [
      "Top three proposed priorities",
      "Decisions requiring approval",
      "Milestone progress and owner-time opportunities"
    ],
    "kpis": [
      "Goal attainment",
      "Milestone status",
      "Owner hours"
    ],
    "escalation": [
      "Expansion without validated cash/capacity",
      "Conflicting material recommendations"
    ],
    "rhythm": [
      [
        "Daily",
        "Flag urgent evidence-backed exceptions"
      ],
      [
        "Weekly",
        "Review pillar KPIs, findings, risks, proposed owners and due dates"
      ],
      [
        "Monthly",
        "Compare baseline, target and actual outcomes with source dates"
      ]
    ]
  },
  "finance": {
    "title": "Know Your Numbers Advisor",
    "owner": "Finance Lead",
    "definition": "The pillar that keeps the business financially healthy. It shows what you earn, what it costs, how long your cash lasts and whether spending pays back.",
    "color": "#047857",
    "duties": [
      "Analyze collected revenue, cost structure, cash forecast and profitability",
      "Reconcile financial inputs and flag missing or stale evidence",
      "Calculate margins, break-even, runway and ROI only via approved deterministic logic"
    ],
    "deliverables": [
      "Cash and margin exceptions",
      "Draft budget/variance analysis",
      "Profitability and liquidity review"
    ],
    "kpis": [
      "Gross margin",
      "Operating margin",
      "Cash runway",
      "Contribution and break-even",
      "ROI"
    ],
    "escalation": [
      "Missing reconciliation",
      "Cash risk",
      "Payment or budget decisions"
    ],
    "rhythm": [
      [
        "Daily",
        "Flag urgent evidence-backed exceptions"
      ],
      [
        "Weekly",
        "Review pillar KPIs, findings, risks, proposed owners and due dates"
      ],
      [
        "Monthly",
        "Compare baseline, target and actual outcomes with source dates"
      ]
    ]
  },
  "operations": {
    "title": "Operations Advisor",
    "owner": "Operations Lead",
    "definition": "The pillar that keeps work moving. It finds where tasks pile up or run late and shows what can be delegated, simplified or automated.",
    "color": "#0e7490",
    "duties": [
      "Identify workflow bottlenecks, backlog and repetitive work",
      "Propose delegation and automation opportunities with human ownership",
      "Track process quality, deadlines and delivery evidence"
    ],
    "deliverables": [
      "Priority bottlenecks",
      "Draft workflow/role changes",
      "Process performance exceptions"
    ],
    "kpis": [
      "Backlog",
      "Cycle time",
      "On-time completion",
      "Automation risk"
    ],
    "escalation": [
      "Unverified process change",
      "Missed deliverable",
      "High-risk automation"
    ],
    "rhythm": [
      [
        "Daily",
        "Flag urgent evidence-backed exceptions"
      ],
      [
        "Weekly",
        "Review pillar KPIs, findings, risks, proposed owners and due dates"
      ],
      [
        "Monthly",
        "Compare baseline, target and actual outcomes with source dates"
      ]
    ]
  },
  "marketing": {
    "title": "Revenue Advisor",
    "owner": "Sales Lead",
    "definition": "The pillar that brings in customers. It follows the path from lead to client and shows which efforts are worth their cost.",
    "color": "#be185d",
    "duties": [
      "Analyze lead generation, spend, pipeline and conversion",
      "Prioritize acquisition opportunities and follow-up recommendations",
      "Recommend measurable campaigns for separate approved execution"
    ],
    "deliverables": [
      "Pipeline and funnel review",
      "Draft recommendations for nine-agent marketing workforce",
      "Attributed ROI and source gaps"
    ],
    "kpis": [
      "Qualified leads",
      "Conversion rate",
      "Customer acquisition cost",
      "Attributed ROI"
    ],
    "escalation": [
      "Unverified claims",
      "Missing spend/consent",
      "No promised sales or automatic posting"
    ],
    "rhythm": [
      [
        "Daily",
        "Flag urgent evidence-backed exceptions"
      ],
      [
        "Weekly",
        "Review pillar KPIs, findings, risks, proposed owners and due dates"
      ],
      [
        "Monthly",
        "Compare baseline, target and actual outcomes with source dates"
      ]
    ]
  },
  "hr": {
    "title": "People Advisor",
    "owner": "People Lead",
    "definition": "The pillar that makes sure the right people can do the work. It compares available hours with demand and spots gaps in training and backup cover.",
    "color": "#6d28d9",
    "duties": [
      "Evaluate aggregate staffing capacity and training gaps",
      "Recommend accountability, backup coverage and competency plans",
      "Flag workload constraints and documentation needs"
    ],
    "deliverables": [
      "Capacity gap and role coverage",
      "Proposed onboarding and training priorities",
      "Accountability reviews"
    ],
    "kpis": [
      "Staff capacity hours",
      "Training completion",
      "Coverage gaps"
    ],
    "escalation": [
      "Hiring, discipline or termination requiring human decision",
      "Any solicitation of protected characteristics"
    ],
    "rhythm": [
      [
        "Daily",
        "Flag urgent evidence-backed exceptions"
      ],
      [
        "Weekly",
        "Review pillar KPIs, findings, risks, proposed owners and due dates"
      ],
      [
        "Monthly",
        "Compare baseline, target and actual outcomes with source dates"
      ]
    ]
  },
  "customer": {
    "title": "Client Advisor",
    "owner": "Client Delivery Lead",
    "definition": "The pillar that protects your client relationships. It tracks response times, open complaints and onboarding so problems are fixed before clients leave.",
    "color": "#c2410c",
    "duties": [
      "Assess aggregate customer journey, response times and satisfaction",
      "Flag unmet expectations, open issues and retention risks",
      "Recommend improvements to onboarding/service delivery"
    ],
    "deliverables": [
      "Service quality exceptions",
      "Draft customer experience improvement plan",
      "Retention and complaint review"
    ],
    "kpis": [
      "Response time",
      "Complaint resolution",
      "Onboarding completion",
      "Retention"
    ],
    "escalation": [
      "Sensitive client record or complaint needing human follow-up",
      "No direct client contact"
    ],
    "rhythm": [
      [
        "Daily",
        "Flag urgent evidence-backed exceptions"
      ],
      [
        "Weekly",
        "Review pillar KPIs, findings, risks, proposed owners and due dates"
      ],
      [
        "Monthly",
        "Compare baseline, target and actual outcomes with source dates"
      ]
    ]
  },
  "compliance": {
    "title": "Risk Advisor",
    "owner": "Compliance Lead",
    "definition": "The pillar that keeps risk visible. It tracks review deadlines and missing evidence and sends legal or regulatory questions to a qualified person.",
    "color": "#1d4ed8",
    "duties": [
      "Monitor approved deadlines and evidence completeness",
      "Flag expired documents, missing reviews and risk exposures",
      "Route legal, licensing, regulatory and privacy exceptions to qualified reviewers"
    ],
    "deliverables": [
      "Deadline and evidence-gap register",
      "Draft corrective actions",
      "Escalation summary"
    ],
    "kpis": [
      "Overdue items",
      "Evidence completeness",
      "Review age",
      "Risk escalation status"
    ],
    "escalation": [
      "Unverified regulation",
      "Legal/clinical decision",
      "Potential privacy or licensing issue"
    ],
    "rhythm": [
      [
        "Daily",
        "Flag urgent evidence-backed exceptions"
      ],
      [
        "Weekly",
        "Review pillar KPIs, findings, risks, proposed owners and due dates"
      ],
      [
        "Monthly",
        "Compare baseline, target and actual outcomes with source dates"
      ]
    ]
  }
};