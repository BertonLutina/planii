import { Router } from 'express'
import * as AppointmentController from '../controllers/Appointment.controller'
import { validate } from '../middleware/validate'
import { appointmentCreateSchema, appointmentUpdateSchema } from '../schemas'

export function appointmentRoutes() {
  const r = Router()
  r.get('/projects/:id/appointments', ...AppointmentController.list)
  r.post('/projects/:id/appointments', validate(appointmentCreateSchema), ...AppointmentController.create)
  r.get('/appointments/ics/:token', ...AppointmentController.icsPublic)
  r.get('/appointments/:id/ics', ...AppointmentController.ics)
  r.post('/appointments/:id/ics-link', ...AppointmentController.icsLink)
  r.post('/appointments/:id/resend', ...AppointmentController.resend)
  r.patch('/appointments/:id', validate(appointmentUpdateSchema), ...AppointmentController.update)
  r.delete('/appointments/:id', ...AppointmentController.remove)
  return r
}
