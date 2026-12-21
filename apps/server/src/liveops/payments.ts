/**
 * Payment abstraction.
 * No purchase can happen in this build: without real provider credentials the
 * checkout call refuses. Tebex/Paddle adapters can implement this interface
 * later, and entitlements are granted only from verified webhooks.
 */

export interface CheckoutInput {
  playerKey: string
  sku: string
  returnUrl: string
}

export interface CheckoutResult {
  url: string
}

export interface PaymentWebhook {
  eventId: string
  playerKey: string
  sku: string
  providerRef: string
  provider: string
}

export interface PaymentProvider {
  id: string
  configured: boolean
  createCheckout(input: CheckoutInput): Promise<CheckoutResult>
  verifyWebhook(
    headers: Record<string, string | string[] | undefined>,
    rawBody: string,
  ): Promise<PaymentWebhook | null>
}

export class PaymentNotConfiguredError extends Error {
  code = 'payments-not-configured'
  constructor(message: string) {
    super(message)
    this.name = 'PaymentNotConfiguredError'
  }
}

const providerId = process.env.PAYMENT_PROVIDER ?? 'unconfigured'

export const paymentProvider: PaymentProvider = {
  id: providerId,
  get configured(): boolean {
    return providerId !== 'unconfigured' && Boolean(process.env.PAYMENT_API_KEY)
  },
  async createCheckout(): Promise<CheckoutResult> {
    throw new PaymentNotConfiguredError(
      'Payments are not configured (Tebex/Paddle credentials missing). No purchase was made.',
    )
  },
  async verifyWebhook(): Promise<PaymentWebhook | null> {
    return null
  },
}
