export interface Mailer {
	send(msg: any): Promise<void>
}