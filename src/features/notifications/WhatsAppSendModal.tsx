import { useEffect, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { buildWhatsAppUrl, isValidIndianPhone } from './whatsappTemplates';
import { Modal } from '@/components/common/Modal';
import { Input } from '@/components/common/Input';
import { Textarea } from '@/components/common/FormControls';
import { Button } from '@/components/common/Button';
import { useToast } from '@/components/common/Toast';

export interface WhatsAppSendModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultPhone: string;
  defaultMessage: string;
  title?: string;
}

export function WhatsAppSendModal({
  isOpen,
  onClose,
  defaultPhone,
  defaultMessage,
  title = 'Send WhatsApp Message',
}: WhatsAppSendModalProps) {
  const { showToast } = useToast();
  const [phone, setPhone] = useState(defaultPhone);
  const [message, setMessage] = useState(defaultMessage);

  useEffect(() => {
    if (!isOpen) return;
    setPhone(defaultPhone);
    setMessage(defaultMessage);
  }, [isOpen, defaultPhone, defaultMessage]);

  const handleOpenWhatsApp = () => {
    if (!isValidIndianPhone(phone)) {
      showToast('Enter a valid 10-digit Indian mobile number.', 'error');
      return;
    }
    const url = buildWhatsAppUrl(phone, message);
    window.open(url, '_blank', 'noopener,noreferrer');
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      description="Review or edit the prefilled message, then send manually in WhatsApp."
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button leftIcon={<MessageCircle className="w-4 h-4" />} onClick={handleOpenWhatsApp}>
            Open WhatsApp
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Input
          label="Customer Mobile Number"
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="10-digit mobile number"
          required
        />
        <Textarea
          label="Editable Message"
          rows={8}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
        <p className="text-[11px] text-ink-muted">
          Note: Messages are sent manually by you through WhatsApp Web / App.
        </p>
      </div>
    </Modal>
  );
}

