import { asyncHandler, auth } from '../middleware/auth'
import * as AppointmentService from '../services/appointment.service'

export const list = [auth, asyncHandler(async (req, res) => {
  res.json({ appointments: await AppointmentService.listAppointments(req.params.id, req.user!.id) })
})]

export const create = [auth, asyncHandler(async (req, res) => {
  res.json({ appointmentId: await AppointmentService.createAppointment(req.params.id, req.user!.id, req.body) })
})]

export const resend = [auth, asyncHandler(async (req, res) => {
  res.json(await AppointmentService.resendAppointmentMail(req.params.id, req.user!.id, req.body || {}))
})]

export const update = [auth, asyncHandler(async (req, res) => {
  await AppointmentService.updateAppointment(req.params.id, req.user!.id, req.body)
  res.json({ ok: true })
})]

export const remove = [auth, asyncHandler(async (req, res) => {
  await AppointmentService.deleteAppointment(req.params.id, req.user!.id)
  res.json({ ok: true })
})]

function sendIcs(res: import('express').Response, f: { filename: string; ics: string }) {
  res.setHeader('Content-Type', 'text/calendar; charset=utf-8')
  res.setHeader('Content-Disposition', `attachment; filename="${f.filename}"`)
  res.send(f.ics)
}

export const ics = [auth, asyncHandler(async (req, res) => {
  sendIcs(res, await AppointmentService.getAppointmentIcs(req.params.id, req.user!.id))
})]

export const icsLink = [auth, asyncHandler(async (req, res) => {
  res.json({ url: await AppointmentService.createIcsLink(req.params.id, req.user!.id) })
})]

export const icsPublic = [asyncHandler(async (req, res) => {
  sendIcs(res, await AppointmentService.getIcsByToken(req.params.token))
})]
