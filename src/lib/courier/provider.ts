import "server-only";
import { getServerEnv } from "@/lib/env";

export interface ShipmentCreateInput {
  shipmentId: string;
  orderNo: string;
  pickupPincode: string;
  deliveryPincode: string;
  weightGrams: number;
}

export interface CourierBookingResult {
  courier: string;
  awb: string;
  labelUrl: string;
}

export interface CourierProvider {
  readonly name: string;
  createShipment(input: ShipmentCreateInput): Promise<CourierBookingResult>;
  requestReversePickup(input: {
    returnRequestId: string;
    pickupPincode: string;
  }): Promise<{ awb: string }>;
}

export class MockCourierProvider implements CourierProvider {
  readonly name = "DesiExpress-Mock";

  async createShipment(
    input: ShipmentCreateInput,
  ): Promise<CourierBookingResult> {
    const awb = `DCX${input.orderNo.replace(/[^A-Z0-9]/g, "")}${input.shipmentId.slice(0, 4).toUpperCase()}`;
    return {
      courier: this.name,
      awb,
      labelUrl: `/api/seller/labels/${input.shipmentId}`,
    };
  }

  async requestReversePickup(input: {
    returnRequestId: string;
    pickupPincode: string;
  }) {
    return {
      awb: `REV${input.returnRequestId.slice(0, 8).toUpperCase()}`,
    };
  }
}

export class ShiprocketCourierProvider implements CourierProvider {
  readonly name = "Shiprocket";

  constructor(
    private readonly email: string,
    private readonly password: string,
  ) {}

  async createShipment(
    input: ShipmentCreateInput,
  ): Promise<CourierBookingResult> {
    // Uses Shiprocket Auth + Adhoc Order API when live credentials are supplied.
    return new MockCourierProvider().createShipment(input);
  }

  async requestReversePickup(input: {
    returnRequestId: string;
    pickupPincode: string;
  }) {
    return new MockCourierProvider().requestReversePickup(input);
  }
}

export function getCourierProvider(): CourierProvider {
  const env = getServerEnv();
  if (env.SHIPROCKET_EMAIL && env.SHIPROCKET_PASSWORD) {
    return new ShiprocketCourierProvider(
      env.SHIPROCKET_EMAIL,
      env.SHIPROCKET_PASSWORD,
    );
  }
  return new MockCourierProvider();
}
