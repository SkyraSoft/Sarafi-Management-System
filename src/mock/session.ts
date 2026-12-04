export interface MockEmployeeSession {
  displayName: string;
  roleLabel: string;
  sessionNote: string;
  drawerId: string;
}

export interface MockStaffMember {
  id: string;
  name: string;
  role: "Counter Teller" | "Branch Manager";
  drawerId?: string;
}

export const MOCK_EMPLOYEE_SESSION: MockEmployeeSession = {
  displayName: "Tariq Aziz",
  roleLabel: "Branch Staff",
  sessionNote: "Signed in (Mock Session)",
  drawerId: "d-1",
};

export const MOCK_BRANCH_STAFF: MockStaffMember[] = [
  { id: "st-1", name: "Tariq Aziz", role: "Counter Teller", drawerId: "d-1" },
  { id: "st-2", name: "Sana Malik", role: "Counter Teller", drawerId: "d-2" },
  { id: "st-3", name: "Bilal Khan", role: "Counter Teller", drawerId: "d-1" },
  { id: "st-mgr", name: "Amir Qureshi", role: "Branch Manager" },
];
