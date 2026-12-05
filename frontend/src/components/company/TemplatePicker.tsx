import { Check, ExternalLink, Loader2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { getApiErrorMessage } from '@/services/api'
import { companyService } from '@/services/company.service'
import type { InvoiceTemplateId } from '@/types/models'
import { cn } from '@/utils/cn'
import { INVOICE_TEMPLATE_OPTIONS, templatePreviewImage } from '@/utils/invoice-templates'

interface TemplatePickerProps {
  value: InvoiceTemplateId
  onChange: (template: InvoiceTemplateId) => void
  /** When set (existing company), offers a preview rendered with the company's own data. */
  companyId?: string
}

export const TemplatePicker = ({ value, onChange, companyId }: TemplatePickerProps) => {
  const [previewing, setPreviewing] = useState(false)
  const selected = INVOICE_TEMPLATE_OPTIONS.find((option) => option.id === value) ?? INVOICE_TEMPLATE_OPTIONS[0]!

  const preview = async () => {
    if (!companyId) return
    setPreviewing(true)
    try {
      await companyService.previewTemplate(companyId, value)
    } catch (error) {
      toast.error(getApiErrorMessage(error))
    } finally {
      setPreviewing(false)
    }
  }

  return (
    <div className="space-y-4">
      <div role="radiogroup" aria-label="Šablon fakture" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {INVOICE_TEMPLATE_OPTIONS.map((option) => {
          const active = option.id === value
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={active}
              title={option.description}
              onClick={() => onChange(option.id)}
              className={cn(
                'group relative overflow-hidden rounded-lg border bg-card text-left transition',
                'focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
                active ? 'border-primary ring-2 ring-primary' : 'hover:border-foreground/30',
              )}
            >
              <img
                src={templatePreviewImage(option.id)}
                alt={`Šablon ${option.name}`}
                loading="lazy"
                className="aspect-[210/297] w-full border-b bg-white object-cover object-top"
              />
              <span className="flex items-center justify-between gap-2 px-2.5 py-2 text-sm font-medium">
                {option.name}
                {active && (
                  <span className="flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                    <Check className="size-3.5" />
                  </span>
                )}
              </span>
            </button>
          )
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-muted/50 px-3 py-2.5 text-sm">
        <p>
          <span className="font-medium">{selected.name}:</span> <span className="text-muted-foreground">{selected.description}</span>
        </p>
        {companyId && (
          <Button type="button" variant="outline" size="sm" disabled={previewing} onClick={() => void preview()}>
            {previewing ? <Loader2 className="animate-spin" /> : <ExternalLink />}
            Pregled sa podacima firme
          </Button>
        )}
      </div>
    </div>
  )
}
