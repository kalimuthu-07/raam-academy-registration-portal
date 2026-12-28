export interface SeedMember {
  slotOrder: number;
  fullName: string;
  registrationNumber: string | null;
}

export interface SeedTeam {
  teamNumber: number;
  group: "Boys" | "Girls";
  expectedMemberCount: number;
  members: SeedMember[];
}

export interface SeedProject {
  projectNumber: number;
  categoryCode: "A" | "B" | "C" | "D";
  categoryName: string;
  title: string;
  problemStatement: string;
}

export const CATEGORY_DEFINITIONS = [
  {
    code: "A" as const,
    label: "CATEGORY A – Education and Campus Automation",
    shortLabel: "Category A",
    title: "Education and Campus Automation",
  },
  {
    code: "B" as const,
    label: "CATEGORY B – Communication and Administrative Automation",
    shortLabel: "Category B",
    title: "Communication and Administrative Automation",
  },
  {
    code: "C" as const,
    label: "CATEGORY C – Customer, Business and Marketing Applications",
    shortLabel: "Category C",
    title: "Customer, Business and Marketing Applications",
  },
  {
    code: "D" as const,
    label: "CATEGORY D – Advanced AI and Multi-Agent Applications",
    shortLabel: "Category D",
    title: "Advanced AI and Multi-Agent Applications",
  },
] as const;

// Latest approved team allocation. Students were identified by their NO. in the
// Student Name Verification PDF; registrationNumber is the college register number.
// Official roster: 54 | Active: 53 | 34 Boys (10 teams of 3, 2 teams of 2) | 19 Girls (5 teams of 3, 2 teams of 2) | 19 teams
// Lateral-entry students:
//   - K. V. VISHAL (Team 07): 910625103305
//   - S. SAHANA (Team 15): 910625103303
//   - S. SWATHI SREE (Team 18): 910625103304
export const OFFICIAL_TEAMS: SeedTeam[] = [
  {
    teamNumber: 1,
    group: "Boys",
    expectedMemberCount: 3,
    members: [
      { slotOrder: 1, fullName: "SRI VARSAN P S", registrationNumber: "910625103082" },
      { slotOrder: 2, fullName: "SUNDARABALAN S P", registrationNumber: "910625103088" },
      { slotOrder: 3, fullName: "VISHAL M", registrationNumber: "910625103105" },
    ],
  },
  {
    teamNumber: 2,
    group: "Boys",
    expectedMemberCount: 3,
    members: [
      { slotOrder: 1, fullName: "SAGAR M", registrationNumber: "910625103064" },
      { slotOrder: 2, fullName: "SANTHOSH KUMAR K M", registrationNumber: "910625103068" },
      { slotOrder: 3, fullName: "SANDEEPKUMAR M", registrationNumber: "910625103065" },
    ],
  },
  {
    teamNumber: 3,
    group: "Boys",
    expectedMemberCount: 2,
    members: [
      { slotOrder: 1, fullName: "SATHISH N P", registrationNumber: "910625103073" },
      { slotOrder: 2, fullName: "SANJAYKUMAR C K", registrationNumber: "910625103066" },
    ],
  },
  {
    teamNumber: 4,
    group: "Boys",
    expectedMemberCount: 3,
    members: [
      { slotOrder: 1, fullName: "SANTHOSH B", registrationNumber: "910625103067" },
      { slotOrder: 2, fullName: "SANTHOSHKUMARAN K", registrationNumber: "910625103070" },
      { slotOrder: 3, fullName: "SARAVANAVEL M", registrationNumber: "910625103071" },
    ],
  },
  {
    teamNumber: 5,
    group: "Boys",
    expectedMemberCount: 3,
    members: [
      { slotOrder: 1, fullName: "SYED MOHAMMED M", registrationNumber: "910625103091" },
      { slotOrder: 2, fullName: "THAMEEM ANSHARI S", registrationNumber: "910625103093" },
      { slotOrder: 3, fullName: "VENU KARTHIKEYAN K", registrationNumber: "910625103101" },
    ],
  },
  {
    teamNumber: 6,
    group: "Boys",
    expectedMemberCount: 3,
    members: [
      { slotOrder: 1, fullName: "SATHISHKUMAR B E", registrationNumber: "910625103074" },
      { slotOrder: 2, fullName: "SHRISUTHAN K", registrationNumber: "910625103078" },
      { slotOrder: 3, fullName: "SIVABALAN B", registrationNumber: "910625103079" },
    ],
  },
  {
    teamNumber: 7,
    group: "Boys",
    expectedMemberCount: 3,
    members: [
      { slotOrder: 1, fullName: "PRAGATHEESWARAN M", registrationNumber: "910625103058" },
      { slotOrder: 2, fullName: "K. V. VISHAL", registrationNumber: "910625103305" },
      { slotOrder: 3, fullName: "THARUN S", registrationNumber: "910625103095" },
    ],
  },
  {
    teamNumber: 8,
    group: "Boys",
    expectedMemberCount: 3,
    members: [
      { slotOrder: 1, fullName: "TARUN KRISHNA T", registrationNumber: "910625103092" },
      { slotOrder: 2, fullName: "SRIDESHWARAN A", registrationNumber: "910625103083" },
      { slotOrder: 3, fullName: "VIKRAM M", registrationNumber: "910625103104" },
    ],
  },
  {
    teamNumber: 9,
    group: "Boys",
    expectedMemberCount: 3,
    members: [
      { slotOrder: 1, fullName: "PARTHA SARATHI P", registrationNumber: "910625103056" },
      { slotOrder: 2, fullName: "PRASANNAVENKATESAN D J", registrationNumber: "910625103059" },
      { slotOrder: 3, fullName: "PRAVEEN S", registrationNumber: "910625103060" },
    ],
  },
  {
    teamNumber: 10,
    group: "Boys",
    expectedMemberCount: 3,
    members: [
      { slotOrder: 1, fullName: "VIJAYPANDI D", registrationNumber: "910625103103" },
      { slotOrder: 2, fullName: "VIGNESH M", registrationNumber: "910625103102" },
      { slotOrder: 3, fullName: "THARUN K", registrationNumber: "910625103094" },
    ],
  },
  {
    teamNumber: 11,
    group: "Boys",
    expectedMemberCount: 3,
    members: [
      { slotOrder: 1, fullName: "VARUNRAJ S", registrationNumber: "910625103100" },
      { slotOrder: 2, fullName: "VISHWAJITH P R", registrationNumber: "910625103107" },
      { slotOrder: 3, fullName: "THARUN AMBETH S", registrationNumber: "910625103096" },
    ],
  },
  {
    teamNumber: 12,
    group: "Boys",
    expectedMemberCount: 2,
    members: [
      { slotOrder: 1, fullName: "SATHISH M", registrationNumber: "910625103072" },
      { slotOrder: 2, fullName: "UDHAYAMOORTHY V", registrationNumber: "910625103098" },
    ],
  },
  {
    teamNumber: 13,
    group: "Girls",
    expectedMemberCount: 3,
    members: [
      { slotOrder: 1, fullName: "SHAHANA SRI V", registrationNumber: "910625103075" },
      { slotOrder: 2, fullName: "RAKSHANA SHRI K", registrationNumber: "910625103063" },
      { slotOrder: 3, fullName: "VISHALI GANGATHARAN L G", registrationNumber: "910625103106" },
    ],
  },
  {
    teamNumber: 14,
    group: "Girls",
    expectedMemberCount: 2,
    members: [
      { slotOrder: 1, fullName: "SOWMIYA SRI A V N", registrationNumber: "910625103080" },
      { slotOrder: 2, fullName: "SRUTHI K", registrationNumber: "910625103087" },
    ],
  },
  {
    teamNumber: 15,
    group: "Girls",
    expectedMemberCount: 3,
    members: [
      { slotOrder: 1, fullName: "S. SAHANA", registrationNumber: "910625103303" },
      { slotOrder: 2, fullName: "SRIDEVI K M", registrationNumber: "910625103084" },
      { slotOrder: 3, fullName: "SRI KAVITHA G", registrationNumber: "910625103081" },
    ],
  },
  {
    teamNumber: 16,
    group: "Girls",
    expectedMemberCount: 3,
    members: [
      { slotOrder: 1, fullName: "SRIKAMALIDEVI T G", registrationNumber: "910625103086" },
      { slotOrder: 2, fullName: "VARSHINI SONA P S", registrationNumber: "910625103099" },
      { slotOrder: 3, fullName: "RAJESHWARI G R", registrationNumber: "910625103062" },
    ],
  },
  {
    teamNumber: 17,
    group: "Girls",
    expectedMemberCount: 2,
    members: [
      { slotOrder: 1, fullName: "POORNIMA G S", registrationNumber: "910625103057" },
      { slotOrder: 2, fullName: "UBASHREE E", registrationNumber: "910625103097" },
    ],
  },
  {
    teamNumber: 18,
    group: "Girls",
    expectedMemberCount: 3,
    members: [
      { slotOrder: 1, fullName: "SWETHA T R S", registrationNumber: "910625103090" },
      { slotOrder: 2, fullName: "SHAVITHA ESWARI S", registrationNumber: "910625103076" },
      { slotOrder: 3, fullName: "S. SWATHI SREE", registrationNumber: "910625103304" },
    ],
  },
  {
    teamNumber: 19,
    group: "Girls",
    expectedMemberCount: 3,
    members: [
      { slotOrder: 1, fullName: "SWATHI K", registrationNumber: "910625103089" },
      { slotOrder: 2, fullName: "SRIJEYANANTHINI N", registrationNumber: "910625103085" },
      { slotOrder: 3, fullName: "SANTHOSHI B R", registrationNumber: "910625103069" },
    ],
  },
];

// Official roster students excluded from this capstone's active allocation.
export const INACTIVE_STUDENTS = [
  {
    fullName: "PUVANESH S",
    registrationNumber: "910625103061",
    group: "Boys" as const,
    status: "Inactive" as const,
    reason: "Absent",
  },
];

// Exact 19 Capstone Problem Statements from RAAM_Academy_Registration_Portal_Build_Brief.pdf
// and RAAM_Academy_Final_Capstone_Problem_Statements_1.pdf
export const OFFICIAL_PROJECTS: SeedProject[] = [
  {
    projectNumber: 1,
    categoryCode: "A",
    categoryName: "Education and Campus Automation",
    title: "Smart Campus AI Helpdesk",
    problemStatement:
      "Build an AI-powered campus helpdesk that answers students' questions using college regulations, course documents and academic PDFs. It should collect unresolved enquiries, classify them by department, record them in Google Sheets and notify the appropriate staff through Gmail or Telegram.",
  },
  {
    projectNumber: 2,
    categoryCode: "A",
    categoryName: "Education and Campus Automation",
    title: "AI Student Academic Planner",
    problemStatement:
      "Build a Telegram-based academic planner that understands students' assignment deadlines, examinations and study tasks from normal messages. It should extract task dates, maintain a task register in Google Sheets, identify overdue activities and automatically send reminders through Telegram.",
  },
  {
    projectNumber: 3,
    categoryCode: "A",
    categoryName: "Education and Campus Automation",
    title: "AI College Admission and Application Assistant",
    problemStatement:
      "Develop an automated admission assistance system that answers course-related questions using college prospectuses, collects applicant information, checks whether required details are available, stores applications in Google Sheets and sends acknowledgement and follow-up emails.",
  },
  {
    projectNumber: 4,
    categoryCode: "A",
    categoryName: "Education and Campus Automation",
    title: "Smart Library Management Assistant",
    problemStatement:
      "Build a Telegram-based library assistant that helps students search for books, check availability using a library spreadsheet and record borrowing requests. It should calculate due dates, identify overdue books and send return reminders to students and notifications to the librarian.",
  },
  {
    projectNumber: 5,
    categoryCode: "A",
    categoryName: "Education and Campus Automation",
    title: "AI Workshop and Event Registration Manager",
    problemStatement:
      "Create an automated system for managing college workshops and events. It should collect participant registrations, validate required information, prevent duplicate registrations, maintain participant records in Google Sheets, send confirmation emails and schedule event reminders through Telegram.",
  },
  {
    projectNumber: 6,
    categoryCode: "B",
    categoryName: "Communication and Administrative Automation",
    title: "AI Meeting Minutes and Action Tracker",
    problemStatement:
      "Build an AI system that accepts meeting notes or transcripts, extracts discussion points, decisions, assigned tasks and deadlines, and stores them in Google Sheets. It should notify responsible people through Gmail or Telegram and send automatic reminders for pending tasks.",
  },
  {
    projectNumber: 7,
    categoryCode: "B",
    categoryName: "Communication and Administrative Automation",
    title: "Intelligent Email Classification and Response System",
    problemStatement:
      "Develop an intelligent Gmail management system that reads incoming emails, classifies them into categories such as enquiries, complaints, meeting requests and applications, applies appropriate Gmail labels and generates relevant replies for human approval before sending.",
  },
  {
    projectNumber: 8,
    categoryCode: "B",
    categoryName: "Communication and Administrative Automation",
    title: "AI IT Support and Complaint Ticketing System",
    problemStatement:
      "Create an AI-powered IT support assistant that accepts complaints about computers, networks, software and login problems. It should classify the issue, provide solutions using a technical knowledge document, create a ticket in Google Sheets and notify the support team about urgent issues.",
  },
  {
    projectNumber: 9,
    categoryCode: "B",
    categoryName: "Communication and Administrative Automation",
    title: "AI Resume and Placement Application Organizer",
    problemStatement:
      "Build an AI-powered placement application management system that accepts student resumes in PDF format, extracts skills and educational details, organizes applications by job category, maintains applicant records in Google Sheets and sends acknowledgement emails to applicants. All recruitment decisions must remain with human reviewers.",
  },
  {
    projectNumber: 10,
    categoryCode: "B",
    categoryName: "Communication and Administrative Automation",
    title: "Smart Laboratory Equipment Booking and Maintenance System",
    problemStatement:
      "Develop a laboratory management assistant that receives equipment booking and maintenance requests, checks equipment availability using Google Sheets, records reservations, identifies equipment problems and notifies laboratory staff. It should also send reminders for pending equipment returns and maintenance activities.",
  },
  {
    projectNumber: 11,
    categoryCode: "C",
    categoryName: "Customer, Business and Marketing Applications",
    title: "AI Customer Feedback and Complaint Management System",
    problemStatement:
      "Build an AI-based feedback management system that receives customer feedback through email or Telegram, identifies whether it is positive, negative or a suggestion, records it in Google Sheets, alerts the responsible department about serious complaints and sends appropriate acknowledgement messages.",
  },
  {
    projectNumber: 12,
    categoryCode: "C",
    categoryName: "Customer, Business and Marketing Applications",
    title: "AI Invoice and Expense Processing Assistant",
    problemStatement:
      "Create an AI-powered expense processing system that accepts invoice and receipt documents, extracts vendor names, dates and amounts, checks whether mandatory information is available, calculates expense totals and records the claims in Google Sheets. It should notify the accounts team for manual verification and approval before reimbursement.",
  },
  {
    projectNumber: 13,
    categoryCode: "C",
    categoryName: "Customer, Business and Marketing Applications",
    title: "AI E-Commerce Order and Return Support Assistant",
    problemStatement:
      "Develop a customer support chatbot that answers product-related questions using a product catalogue, retrieves sample order information from Google Sheets, classifies customer requests into order enquiries, delivery issues and return requests, records complaints and sends updates through email or Telegram.",
  },
  {
    projectNumber: 14,
    categoryCode: "C",
    categoryName: "Customer, Business and Marketing Applications",
    title: "AI Training Course Recommendation and Enrollment Assistant",
    problemStatement:
      "Build an AI counselling assistant that understands a user's interests, recommends suitable training programmes from course documents, collects enrolment details, stores interested applicants in Google Sheets and sends course information and follow-up emails.",
  },
  {
    projectNumber: 15,
    categoryCode: "C",
    categoryName: "Customer, Business and Marketing Applications",
    title: "AI Social Media Campaign Planning and Management System",
    problemStatement:
      "Create an AI-powered marketing automation system that generates a multi-day content calendar, writes platform-specific promotional content, stores campaign plans in Google Sheets, sends posts for approval and publishes approved content to LinkedIn. It should also track draft and published status.",
  },
  {
    projectNumber: 16,
    categoryCode: "D",
    categoryName: "Advanced AI and Multi-Agent Applications",
    title: "AI Sales Lead Management and Follow-up Assistant",
    problemStatement:
      "Build an AI sales assistant that captures potential customer enquiries through forms or Telegram, extracts contact and requirement details, categorizes leads, maintains a sales register in Google Sheets and prepares personalized follow-up emails. It should schedule reminders for leads that have not responded and update their status after replies.",
  },
  {
    projectNumber: 17,
    categoryCode: "D",
    categoryName: "Advanced AI and Multi-Agent Applications",
    title: "AI Hostel and Campus Maintenance Management System",
    problemStatement:
      "Create a Telegram-based maintenance assistant that accepts hostel and campus facility complaints, identifies issue categories such as electrical, plumbing and cleaning, creates maintenance tickets, notifies responsible staff, tracks pending requests in Google Sheets and sends status updates and escalation reminders.",
  },
  {
    projectNumber: 18,
    categoryCode: "D",
    categoryName: "Advanced AI and Multi-Agent Applications",
    title: "AI Research and Academic Literature Assistant",
    problemStatement:
      "Develop an AI research assistant that accepts research papers and academic documents, extracts key information, summarizes findings, classifies papers by research topic, maintains a research reference register in Google Sheets and generates structured research reports for users.",
  },
  {
    projectNumber: 19,
    categoryCode: "D",
    categoryName: "Advanced AI and Multi-Agent Applications",
    title: "Multi-Agent Smart Campus Operations Coordinator",
    problemStatement:
      "Build an intelligent campus operations system using multiple specialized AI agents. One agent should handle student enquiries, another should manage event and registration requests, and another should handle maintenance complaints. The system must route requests to the correct agent, record activities in Google Sheets, send relevant notifications through Gmail or Telegram and track pending tasks through automated reminders.",
  },
];
