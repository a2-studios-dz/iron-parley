/**
 * Email stub.
 * No real email is sent in this build (no paid provider, no signup).
 * Messages are kept in an in-process outbox and logged so the reset link can
 * be retrieved during development and tests.
 */

export interface MailMessage {
  to: string
  subject: string
  text: string
}

let outbox: MailMessage[] = []

export function sendMail(message: MailMessage): void {
  outbox.push(message)
  console.log(`[mail-stub] to=${message.to} subject=${message.subject}`)
  console.log(`[mail-stub] ${message.text}`)
}

export function readOutbox(): MailMessage[] {
  return [...outbox]
}

export function clearOutbox(): void {
  outbox = []
}
