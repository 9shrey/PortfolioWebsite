/** Who, what, where: the one place the site's identity lives. The layout's
 *  JSON-LD, the bars and feet, /cv, the OG images, the room's header and the
 *  terminal all read from here, so a title change is a one-line edit.
 *  The words follow the résumé (public/Shrey_Singh_Resume.pdf): the roles are
 *  internships, so nothing here calls Shrey an engineer. */

export const site = {
  name: "Shrey Singh",
  /** The résumé's own words for the current role. */
  title: "MLOps intern at Agneyas Labs",
  role: "MLOps Intern",
  company: "Agneyas Labs",
  location: "Bengaluru, India",
  url: "https://9shrey.vercel.app",
  email: "9shrey@gmail.com",
  resume: "/Shrey_Singh_Resume.pdf",
  links: {
    github: "https://github.com/9shrey",
    linkedin: "https://linkedin.com/in/9shrey",
  },
  /** The résumé's summary, word for word: the meta description, the CV. */
  summary:
    "MLOps intern at Agneyas Labs, building an internal AutoML platform; previously a machine learning intern at NetApp, shipping a forecasting pipeline for $150M+ quarterly revenue planning. Builds LLM systems from scratch, including an inference server and an agent evaluation harness.",
  /** The first sentence a visitor reads after the name, in Shrey's voice. */
  tagline: "I build LLM systems from scratch.",
  knowsAbout: [
    "Machine learning",
    "MLOps",
    "LLM inference",
    "LLM agent evaluation",
    "voice agents",
    "time-series forecasting",
    "XGBoost",
    "PyTorch",
    "Triton",
    "retrieval-augmented generation",
    "FastAPI",
    "PostgreSQL",
    "React",
    "Next.js",
  ],
} as const;
