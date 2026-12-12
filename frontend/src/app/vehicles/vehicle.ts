export interface Vehicle {
  vehicleId: number;
  vehicleCode: string;
  line: string;
  headsign: string;
  lat: number;
  lon: number;
  /**
   * Heading in degrees: 0 = north, clockwise (90 = east). ZTM reports it only in 45° steps.
   * Checked against the movement of the vehicles recorded in fixtures/ztm.
   */
  direction: number;
  speed: number;
  delaySeconds: number;
  readAt: string;
}
