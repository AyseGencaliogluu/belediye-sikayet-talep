export type TicketListItem = { id: number; title: string; status: string; createdAt: string }
export type Message = { id: number; ticketId: number; role: string; text: string; createdAt: string }
export type Ticket = { id: number; title: string; content: string; status: string; createdAt: string; messages: Message[] }
