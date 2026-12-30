import api from './api';

const paymentService = {
  getAll:        ()         => api.get('/payments'),
  initiate:      (data)     => api.post('/payments/initiate', data),
  verify:        (reference) => api.get(`/payments/verify/${reference}`),
  adminVerify:   (id)       => api.patch(`/payments/${id}/verify`),
  adminReject:   (id, reason) => api.patch(`/payments/${id}/reject`, { reason }),
  bankTransfer:  (formData) => api.post('/payments/bank-transfer', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
};

export default paymentService;
