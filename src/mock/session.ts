export interface MockEmployeeSession {
  displayName: string;
  roleLabel: string;
  sessionNote: string;
}

export const MOCK_EMPLOYEE_SESSION: MockEmployeeSession = {
  displayName: "Teller / Branch Manager",
  roleLabel: "Branch Staff",
  sessionNote: "Signed in (Mock Session)",
};
