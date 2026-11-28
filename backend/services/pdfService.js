const PDFDocument = require('pdfkit');

/**
 * Generates a PDF buffer for a legalOpinion.
 * @param {Object} legalOpinion - The legalOpinion database document
 * @param {Object} appointment - The related appointment details
 * @param {Object} lawyer - Lawyer user details
 * @param {Object} client - Client user details
 * @returns {Promise<Buffer>} - Resolves to the PDF binary buffer
 */
function generateLegalOpinionPDF(legalOpinion, appointment, lawyer, client) {
  // Graceful fallback for argument name mismatch
  const lawyerObj = lawyer || {};
  const clientObj = client || {};

  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 50, size: 'A4' });
      const buffers = [];

      doc.on('data', buffers.push.bind(buffers));
      doc.on('end', () => {
        const pdfData = Buffer.concat(buffers);
        resolve(pdfData);
      });

      // --- BRANDING HEADER ---
      doc.fillColor('#1E3A8A') // Deep Navy Blue
         .rect(0, 0, 595.28, 20) // Full width top band
         .fill();

      doc.fillColor('#0F172A') // Dark Slate text
         .fontSize(24)
         .font('Helvetica-Bold')
         .text('LawWise', 50, 45)
         .fontSize(10)
         .font('Helvetica')
         .fillColor('#64748B')
         .text('Digital Legal Consultation & Advisory Platform', 50, 70);

      // Legal Seal / Symbol (Scales of Justice indicator)
      doc.fontSize(18)
         .fillColor('#B45309') // Warm Gold
         .font('Helvetica-Bold')
         .text('LEGAL OPINION', 350, 48, { width: 195, align: 'right' })
         .fontSize(9)
         .font('Helvetica')
         .fillColor('#64748B')
         .text('CONFIDENTIAL & PRIVILEGED', 350, 68, { width: 195, align: 'right' });

      // Horizontal separator line
      doc.moveTo(50, 95)
         .lineTo(545, 95)
         .strokeColor('#E2E8F0')
         .lineWidth(1)
         .stroke();

      // --- LAWYER & CLIENT DETAILS ---
      // Lawyer column (left)
      doc.fillColor('#0F172A')
         .fontSize(10)
         .font('Helvetica-Bold')
         .text('LEGAL COUNSEL / ADVOCATE:', 50, 115)
         .font('Helvetica')
         .fontSize(9.5)
         .text(`Adv. ${lawyerObj.name || 'Legal Advocate'}`, 50, 130)
         .text(`Practice Area: ${lawyerObj.practiceArea || 'General Legal Practice'}`, 50, 145)
         .text(`Bar Reg No: ${lawyerObj.barNumber || 'Verified Advocate'}`, 50, 160);

      // Client column (right)
      doc.fillColor('#0F172A')
         .fontSize(10)
         .font('Helvetica-Bold')
         .text('CLIENT & CASE DETAILS:', 320, 115)
         .font('Helvetica')
         .fontSize(9.5)
         .text(`Client Name: ${clientObj.name || 'Client'}`, 320, 130)
         .text(`Client Email: ${clientObj.email || 'N/A'}`, 320, 145)
         .text(`Opinion Date: ${new Date(legalOpinion.date || Date.now()).toLocaleDateString()}`, 320, 160)
         .text(`Case / Appt Ref: ${appointment._id.toString().slice(-8).toUpperCase()}`, 320, 175);

      // Separator line
      doc.moveTo(50, 195)
         .lineTo(545, 195)
         .strokeColor('#E2E8F0')
         .stroke();

      // --- LEGAL ASSESSMENT ---
      doc.fillColor('#0F172A')
         .fontSize(11)
         .font('Helvetica-Bold')
         .text('LEGAL ASSESSMENT & MATTER SUMMARY', 50, 215)
         .fontSize(9.5)
         .font('Helvetica')
         .fillColor('#334155')
         .text(legalOpinion.legalAssessment || 'General legal assessment conducted during virtual consultation.', 50, 235, { width: 495, align: 'justify' });

      // --- RECOMMENDATIONS TABLE HEADER ---
      let currentY = 285;
      doc.fillColor('#0F172A')
         .fontSize(11)
         .font('Helvetica-Bold')
         .text('RECOMMENDED LEGAL ACTIONS & STEPS', 50, currentY);

      currentY += 20;
      
      // Table Header Row Background
      doc.fillColor('#F1F5F9')
         .rect(50, currentY, 495, 20)
         .fill();

      doc.fillColor('#475569')
         .fontSize(8.5)
         .font('Helvetica-Bold')
         .text('Action Item / Legal Step', 60, currentY + 6)
         .text('Details / Provisions', 210, currentY + 6)
         .text('Timeline / Deadline', 360, currentY + 6)
         .text('Jurisdiction / Notes', 460, currentY + 6);

      currentY += 20;

      // --- RECOMMENDATIONS LIST ---
      doc.font('Helvetica')
         .fillColor('#0F172A');

      const recs = Array.isArray(legalOpinion.recommendations) ? legalOpinion.recommendations : [];
      recs.forEach((item, index) => {
        // Alternating background colors
        if (index % 2 === 1) {
          doc.fillColor('#F8FAFC')
             .rect(50, currentY, 495, 25)
             .fill();
        }
        
        const action = item.title || item.name || item.actionItem || 'Review Document';
        const details = item.details || item.dosage || 'Standard procedure';
        const timeline = item.timeline || item.frequency || 'Within 7 days';
        const notes = item.duration || 'Applicable';

        doc.fillColor('#0F172A')
           .fontSize(9)
           .text(action, 60, currentY + 7, { width: 145 })
           .text(details, 210, currentY + 7, { width: 140 })
           .text(timeline, 360, currentY + 7, { width: 95 })
           .text(notes, 460, currentY + 7, { width: 80 });

        // Add subtle bottom line to row
        doc.moveTo(50, currentY + 25)
           .lineTo(545, currentY + 25)
           .strokeColor('#F1F5F9')
           .stroke();

        currentY += 25;
      });

      currentY += 20;

      // --- ADDITIONAL NOTES ---
      if (legalOpinion.notes) {
        doc.fillColor('#0F172A')
           .fontSize(10)
           .font('Helvetica-Bold')
           .text('ADVOCATE\'S ADVISORY NOTES & STATUTORY CAUTIONS', 50, currentY);

        currentY += 15;
        doc.fontSize(9)
           .font('Helvetica')
           .fillColor('#475569')
           .text(legalOpinion.notes, 50, currentY, { width: 495, align: 'justify' });

        currentY += doc.heightOfString(legalOpinion.notes, { width: 495 }) + 30;
      } else {
        currentY += 20;
      }

      // --- SIGNATURE SECTION ---
      if (currentY > 700) {
        doc.addPage();
        currentY = 50;
      }

      doc.moveTo(350, currentY + 35)
         .lineTo(520, currentY + 35)
         .strokeColor('#94A3B8')
         .stroke();

      doc.fillColor('#475569')
         .fontSize(8.5)
         .text('Authorized Electronic Legal Seal', 350, currentY + 40, { width: 170, align: 'center' })
         .text(`Adv. ${lawyerObj.name || 'Counsel'}`, 350, currentY + 52, { width: 170, align: 'center' })
         .text(`${lawyerObj.practiceArea || 'Legal Advocate'}`, 350, currentY + 64, { width: 170, align: 'center' });

      // --- FOOTER ---
      doc.fillColor('#94A3B8')
         .fontSize(7.5)
         .text('This is a digitally issued and confidential legal opinion document generated on the LawWise platform.', 50, 780, { align: 'center' })
         .text('Privileged attorney-client communication. For queries, consult your designated advocate through LawWise.', 50, 790, { align: 'center' });

      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}

/**
 * Generates a PDF buffer for a payment invoice.
 * @param {Object} appointment - The appointment database document
 * @param {Object} lawyer - Lawyer user details
 * @param {Object} client - Client user details
 * @returns {Promise<Buffer>} - Resolves to the PDF binary buffer
 */
function generateInvoicePDF(appointment, lawyer, client) {
  const lawyerObj = lawyer || {};
  const clientObj = client || {};

  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 50, size: 'A4' });
      const buffers = [];

      doc.on('data', buffers.push.bind(buffers));
      doc.on('end', () => {
        const pdfData = Buffer.concat(buffers);
        resolve(pdfData);
      });

      // --- BRANDING HEADER ---
      doc.fillColor('#1E3A8A') // Navy Blue
         .rect(0, 0, 595.28, 20)
         .fill();

      doc.fillColor('#0F172A')
         .fontSize(24)
         .font('Helvetica-Bold')
         .text('LawWise', 50, 45)
         .fontSize(10)
         .font('Helvetica')
         .fillColor('#64748B')
         .text('Legal Consultation Platform', 50, 70);

      // INVOICE title
      doc.fontSize(22)
         .fillColor('#1E3A8A')
         .font('Helvetica-Bold')
         .text('INVOICE / RECEIPT', 300, 45, { width: 245, align: 'right' });

      // Horizontal separator line
      doc.moveTo(50, 95)
         .lineTo(545, 95)
         .strokeColor('#E2E8F0')
         .lineWidth(1)
         .stroke();

      // --- INVOICE & BILLING DETAILS ---
      // Left Column: Provider
      doc.fillColor('#0F172A')
         .fontSize(10)
         .font('Helvetica-Bold')
         .text('PROVIDER / BILLING FROM:', 50, 115)
         .font('Helvetica')
         .fontSize(9.5)
         .text('LawWise Legal Solutions', 50, 130)
         .text(`Consultant: Adv. ${lawyerObj.name || 'Advocate'}`, 50, 145)
         .text(`Practice Area: ${lawyerObj.practiceArea || 'Legal Consultation'}`, 50, 160);

      // Right Column: Client
      const invoiceNo = `INV-${appointment._id.toString().slice(-6).toUpperCase()}`;
      doc.fillColor('#0F172A')
         .fontSize(10)
         .font('Helvetica-Bold')
         .text('CLIENT / BILLING TO:', 320, 115)
         .font('Helvetica')
         .fontSize(9.5)
         .text(`Name: ${clientObj.name || 'Client'}`, 320, 130)
         .text(`Email: ${clientObj.email || 'N/A'}`, 320, 145)
         .text(`Invoice Date: ${new Date(appointment.updatedAt || Date.now()).toLocaleDateString()}`, 320, 160)
         .text(`Invoice No: ${invoiceNo}`, 320, 175);

      // Separator line
      doc.moveTo(50, 200)
         .lineTo(545, 200)
         .strokeColor('#E2E8F0')
         .stroke();

      // --- TRANSACTION DETAILS ---
      doc.fillColor('#0F172A')
         .fontSize(11)
         .font('Helvetica-Bold')
         .text('TRANSACTION INFORMATION', 50, 220);

      doc.fontSize(9.5)
         .font('Helvetica')
         .fillColor('#334155')
         .text(`Payment Gateway: Razorpay Secure Processing`, 50, 240)
         .text(`Transaction Reference: ${appointment.paymentId || 'N/A'}`, 50, 255)
         .text(`Payment Status: Paid`, 50, 270);

      // --- ITEMIZATION TABLE ---
      let currentY = 310;
      doc.fillColor('#0F172A')
         .fontSize(11)
         .font('Helvetica-Bold')
         .text('BILLING DETAILS', 50, currentY);

      currentY += 20;
      
      // Table Header Row Background
      doc.fillColor('#F1F5F9')
         .rect(50, currentY, 495, 20)
         .fill();

      doc.fillColor('#475569')
         .fontSize(8.5)
         .font('Helvetica-Bold')
         .text('Description', 60, currentY + 6)
         .text('Fee (INR)', 450, currentY + 6, { width: 80, align: 'right' });

      currentY += 20;

      const fee = lawyerObj.consultationFee || 1000;

      // Table Row Content
      doc.fillColor('#0F172A')
         .font('Helvetica')
         .fontSize(9)
         .text(`Legal Consultation with Adv. ${lawyerObj.name || 'Advocate'} (${lawyerObj.practiceArea || 'Legal Consultation'})`, 60, currentY + 8, { width: 350 })
         .text(`${appointment.date} @ ${appointment.startTime}`, 60, currentY + 22, { width: 350 })
         .text(`₹${fee}.00`, 450, currentY + 8, { width: 80, align: 'right' });

      // Add bottom line to row
      doc.moveTo(50, currentY + 40)
         .lineTo(545, currentY + 40)
         .strokeColor('#F1F5F9')
         .stroke();

      currentY += 40;

      // --- TOTAL SECTION ---
      currentY += 20;
      doc.fillColor('#F8FAFC')
         .rect(300, currentY, 245, 50)
         .fill();

      doc.fillColor('#475569')
         .fontSize(9)
         .font('Helvetica-Bold')
         .text('Subtotal:', 310, currentY + 10)
         .text(`₹${fee}.00`, 440, currentY + 10, { width: 95, align: 'right' })
         .fillColor('#1E3A8A')
         .fontSize(11)
         .text('Total Paid:', 310, currentY + 30)
         .text(`₹${fee}.00`, 440, currentY + 30, { width: 95, align: 'right' });

      // --- FOOTER ---
      doc.fillColor('#94A3B8')
         .fontSize(8)
         .text('This is an official computer-generated receipt. No physical signature is required.', 50, 780, { align: 'center' })
         .text('Thank you for choosing LawWise for your legal consultation needs.', 50, 790, { align: 'center' });

      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}

module.exports = {
  generateLegalOpinionPDF,
  generateInvoicePDF,
  generateAppointmentReceipt: generateInvoicePDF
};
