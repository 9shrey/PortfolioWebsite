export interface SkillGroup {
  label: string;
  /** Short line describing where this group actually gets used, drawn from the
   *  projects and roles already on the site. */
  note: string;
  items: string[];
}

export const skillGroups: SkillGroup[] = [
  {
    label: "CS Fundamentals",
    note: "What the concurrency and scheduling work actually leans on.",
    items: ["Data Structures", "Algorithms", "Operating Systems", "Object-Oriented Programming", "DBMS"],
  },
  {
    label: "Languages",
    note: "Python for everything modelling; TypeScript for the surfaces on top.",
    items: ["Python", "TypeScript", "JavaScript", "SQL", "Java", "C++", "HTML", "CSS"],
  },
  {
    label: "Frameworks",
    note: "The product around the model: dashboards, APIs and live connections.",
    items: ["React", "Next.js", "Node.js", "Express", "FastAPI", "Flask", "Angular", "REST APIs", "WebSockets"],
  },
  {
    label: "Machine Learning",
    note: "From forecasting at NetApp to an inference engine written from scratch.",
    items: ["PyTorch", "Scikit-learn", "XGBoost", "Pandas", "NumPy", "Time-Series Forecasting"],
  },
  {
    label: "Databases and Tools",
    note: "Whatever it takes to make a result reproducible by someone else.",
    items: ["PostgreSQL", "SQLite", "Docker", "Git", "Linux", "GitHub Actions", "CI/CD", "Unit Testing", "Vercel"],
  },
];
