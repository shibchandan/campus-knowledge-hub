export const academicPrograms = [
  {
    id: "btech",
    name: "BTech",
    branch: "Multiple Engineering Branches",
    description: "Choose a branch, then open its semester-wise subjects."
  },
  {
    id: "mca",
    name: "MCA",
    branch: "Application Domains",
    description: "Choose an MCA domain and view its 4-semester structure."
  },
  {
    id: "mtech",
    name: "MTech",
    branch: "Advanced Specializations",
    description: "Choose a specialization and open its 4-semester plan."
  },
  {
    id: "phd",
    name: "PhD",
    branch: "Research Domains",
    description: "Choose a research domain and explore phase-wise subjects."
  }
];

const programDefinitions = {
  btech: {
    name: "BTech",
    branchLabel: "Engineering Branch",
    branches: []
  },
  mca: {
    name: "MCA",
    branchLabel: "MCA Domain",
    branches: []
  },
  mtech: {
    name: "MTech",
    branchLabel: "MTech Specialization",
    branches: []
  },
  phd: {
    name: "PhD",
    branchLabel: "Research Domain",
    branches: []
  }
};

export const subjectCategories = [
  {
    id: "notice",
    label: "Notice",
    icon: "notice",
    description: "Department updates, exam notices, and academic announcements."
  },
  {
    id: "syllabus",
    label: "Syllabus",
    icon: "syllabus",
    description: "Official syllabus, unit structure, and marking scheme."
  },
  {
    id: "books",
    label: "Books",
    icon: "books",
    description: "Reference books, author materials, and recommended reading lists."
  },
  {
    id: "class-notes",
    label: "Class Notes",
    icon: "class-notes",
    description: "Daily handwritten and typed notes shared by faculty and students."
  },
  {
    id: "pdf-ppt",
    label: "PDF / PPT",
    icon: "pdf-ppt",
    description: "Presentation decks, summary PDFs, and slide-based resources."
  },
  {
    id: "pyq",
    label: "PYQ",
    icon: "pyq",
    description: "Previous year question papers with solutions and answer patterns."
  },
  {
    id: "lecture",
    label: "Lecture",
    icon: "lecture",
    description: "Recorded and live lecture links with faculty-wise organization."
  },
  {
    id: "lab",
    label: "Lab",
    icon: "lab",
    description: "Lab manuals, experiment sheets, and viva preparation material."
  },
  {
    id: "suggestion",
    label: "Suggestion",
    icon: "suggestion",
    description: "Important topics, exam suggestions, and topper guidance."
  },
  {
    id: "assignment",
    label: "Assignment",
    icon: "assignment",
    description: "Class assignments, homework sheets, and project deadlines."
  },
  {
    id: "project",
    label: "Project",
    icon: "project",
    description: "Mini-projects, major projects, source code, and design reports."
  },
  {
    id: "extra-resource",
    label: "Extra Resource",
    icon: "extra-resource",
    description: "General study materials, external references, and miscellaneous resources."
  }
];

export function getProgramById(programId) {
  const program = programDefinitions[programId];
  return program ? { id: programId, ...program } : null;
}

export function getBranchById(program, branchId) {
  return program?.branches?.find((branch) => branch.id === branchId) || null;
}

export function getSemesterById(branch, semesterId) {
  return branch?.semesters?.find((semester) => semester.id === semesterId) || null;
}

export function getSubjectById(semester, subjectId) {
  return semester?.subjects?.find((subject) => subject.id === subjectId) || null;
}
