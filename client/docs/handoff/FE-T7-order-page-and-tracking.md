# FE-T7: Order confirmation

Purpose: the page shown after an order is sent to the owner on WhatsApp.

## What was built
- `pages/OrderConfirmation.tsx` (route `order/:orderNumber`): order number, next steps, hold time, Open WhatsApp, Copy message, the message text, items, total, address
- `components/shop/OrderItems.tsx`, `components/ui/CopyButton.tsx`
- `lib/format.ts` `formatDateTime`, `lib/whatsapp.ts` `messageFromWhatsappUrl`

## How other parts use it
- Customers follow up with the owner in their WhatsApp order conversation, including their order number
- Copy to clipboard: `<CopyButton text="..." label="Copy" />`
- Show money lines of an order: `<OrderItems items={order.items} />`
- Read the server's message back from its link: `messageFromWhatsappUrl(whatsappUrl)`
- Format a server time in Lagos time: `formatDateTime(iso)`

## How to test it
`npm run test`, then the checklist in the task file.

## Assumptions and known limitations
- The confirmation page reads only `sessionStorage` (`vss_last_order`), so another tab or a closed tab shows "We cannot show that order here"
- The hold sentence ("After that the order is cancelled and the items go back on sale") matches the automatic hold release (Section 3)

## Related tasks
- Previous: [FE-T6](./FE-T6-cart-and-checkout.md)
- Next: [FE-T8](./FE-T8-static-pages.md)