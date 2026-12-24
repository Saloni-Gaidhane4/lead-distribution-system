export const ALLOCATION_RULES = {
  HOME_SHIFTING: {
    mandatory: [1],
    rotating: [2, 3, 4],
    rotatingCount: 2,
  },
  OFFICE_RELOCATION: {
    mandatory: [5],
    rotating: [6, 7, 8],
    rotatingCount: 2,
  },
  VEHICLE_TRANSPORTATION: {
    mandatory: [1, 4],
    rotating: [2, 3, 5, 6, 7, 8],
    rotatingCount: 1,
  },
};
