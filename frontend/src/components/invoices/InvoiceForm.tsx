import { AlertTriangle, Loader2, Plus, Trash2, UserPlus } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { ClientDialog } from '@/components/clients/ClientDialog'
import { FormField } from '@/components/FormField'
import { InvoiceTotals } from '@/components/invoices/InvoiceTotals'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { useNextInvoiceNumber } from '@/hooks/useInvoices'
import { useCategories } from '@/hooks/useProducts'
import { CategoryDot } from '@/components/categories/CategoryBadge'
import { UNCATEGORIZED_LABEL } from '@/utils/categories'
import type { Category, Client, Company, InvoiceInput, Product } from '@/types/models'
import { addDays, formatMoney, formatNumber } from '@/utils/format'
import { newCustomLine, newLine, type CustomLine, type InvoiceFormValues, type Line } from './invoice-form-values'
import { calculateLine, round2 } from '@/utils/invoice'

interface InvoiceFormProps {
  company: Company
  products: Product[]
  clients: Client[]
  initial: InvoiceFormValues
  isEdit: boolean
  isSubmitting: boolean
  onSubmit: (input: InvoiceInput) => void
}

export const InvoiceForm = ({ company, products, clients, initial, isEdit, isSubmitting, onSubmit }: InvoiceFormProps) => {
  const [values, setValues] = useState<InvoiceFormValues>(initial)
  const [dueTouched, setDueTouched] = useState(isEdit)
  const [sequenceTouched, setSequenceTouched] = useState(isEdit)
  const [yearTouched, setYearTouched] = useState(isEdit)

  // The year in the number ("F-45/2026") follows the issue date unless it was typed in.
  const issueYear = String(Number(values.issueDate.slice(0, 4)) || new Date().getFullYear())
  const numberYear = yearTouched ? values.numberYear : issueYear
  const year = Number(numberYear)
  const nextNumber = useNextInvoiceNumber(company._id, year, !isEdit)
  const sequence = sequenceTouched ? values.sequence : String(nextNumber.data?.sequence ?? '')
  const productMap = useMemo(() => new Map(products.map((p) => [p._id, p])), [products])
  const { data: categories = [] } = useCategories(company._id)
  // Product picker grouped by category (categories in their order, uncategorised last).
  const productGroups = useMemo(() => {
    const groups = categories
      .map((category): { key: string; category: Category | null; items: Product[] } => ({
        key: category._id,
        category,
        items: products.filter((p) => p.category === category._id),
      }))
      .filter((g) => g.items.length > 0)
    const known = new Set(categories.map((c) => c._id))
    const rest = products.filter((p) => !p.category || !known.has(p.category))
    if (rest.length) groups.push({ key: 'none', category: null, items: rest })
    return groups
  }, [categories, products])

  const patch = (next: Partial<InvoiceFormValues>) => setValues((prev) => ({ ...prev, ...next }))
  const patchLine = (key: string, next: Partial<Line>) =>
    patch({ lines: values.lines.map((line) => (line.key === key ? { ...line, ...next } : line)) })
  const patchCustom = (key: string, next: Partial<CustomLine>) =>
    patch({ customLines: values.customLines.map((line) => (line.key === key ? { ...line, ...next } : line)) })

  // Live calculation – same rounding as the server.
  const rows = values.lines.map((line) => {
    const product = productMap.get(line.productId)
    const quantity = Number(line.quantity) || 0
    const unitPrice = line.lockedPrice ?? product?.price ?? 0
    const vatRate = line.lockedVatRate ?? product?.vatRate ?? company.vatRate
    return { line, product, quantity, unitPrice, vatRate, ...calculateLine(quantity, unitPrice, vatRate) }
  })
  const customRows = values.customLines.map((line) => {
    const amount = Number(line.amount) || 0
    const vatRate = line.vatRate === '' ? company.vatRate : Number(line.vatRate) || 0
    return { line, amount, vatRate, ...calculateLine(1, amount, vatRate) }
  })
  const allRows = [...rows, ...customRows]
  const subtotal = round2(allRows.reduce((sum, r) => sum + r.netAmount, 0))
  const vatTotal = round2(allRows.reduce((sum, r) => sum + r.vatAmount, 0))

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!values.clientId) {
      toast.error('Izaberite kupca')
      return
    }
    // Untouched empty rows are ignored, so an invoice can have only free items (or only products).
    const productRows = rows.filter((r) => r.line.productId || r.line.storedName)
    const filledCustom = customRows.filter((r) => r.line.name.trim() || r.line.amount !== '' || r.line.description.trim())
    if (productRows.length + filledCustom.length === 0) {
      toast.error('Dodajte bar jednu stavku – proizvod ili dodatnu stavku')
      return
    }
    if (productRows.some((r) => !r.product)) {
      toast.error('Izaberite proizvod u svakoj stavci')
      return
    }
    if (productRows.some((r) => r.quantity <= 0)) {
      toast.error('Količina mora biti veća od 0')
      return
    }
    if (filledCustom.some((r) => !r.line.name.trim())) {
      toast.error('Unesite naziv svake dodatne stavke')
      return
    }
    if (filledCustom.some((r) => r.line.amount === '' || Number(r.line.amount) < 0 || Number.isNaN(Number(r.line.amount)))) {
      toast.error('Unesite iznos svake dodatne stavke')
      return
    }
    if (filledCustom.some((r) => r.line.vatRate !== '' && (Number(r.line.vatRate) < 0 || Number(r.line.vatRate) > 100))) {
      toast.error('PDV dodatne stavke mora biti između 0 i 100')
      return
    }
    if (values.serviceDate && values.serviceDateTo && values.serviceDateTo < values.serviceDate) {
      toast.error('Datum prometa "do" ne može biti prije datuma "od"')
      return
    }
    const sequenceNumber = Number(sequence)
    if (sequence !== '' && (!Number.isInteger(sequenceNumber) || sequenceNumber < 1)) {
      toast.error('Broj fakture mora biti cijeli broj veći od 0')
      return
    }
    // On edit, send the number only if it was changed, so other edits never renumber the invoice.
    const numberChanged = !isEdit || sequence !== initial.sequence || numberYear !== initial.numberYear
    if (numberChanged && (!Number.isInteger(year) || year < 2000 || year > 2100)) {
      toast.error('Godina u broju fakture mora biti između 2000 i 2100')
      return
    }
    const sendSequence = sequence !== '' && numberChanged

    onSubmit({
      ...(sendSequence && { sequence: sequenceNumber }),
      ...(numberChanged && { year }),
      clientId: values.clientId,
      issueDate: values.issueDate,
      serviceDate: values.serviceDate || null,
      serviceDateTo: (values.serviceDate && values.serviceDateTo) || null,
      dueDate: values.dueDate || null,
      placeOfIssue: values.placeOfIssue,
      placeOfWork: values.placeOfWork,
      notes: values.notes,
      issuedBy: values.issuedBy,
      stampIds: values.stampIds,
      customItems: filledCustom.map((r) => ({
        name: r.line.name.trim(),
        description: r.line.description.trim(),
        amount: r.amount,
        ...(r.line.vatRate !== '' && { vatRate: Number(r.line.vatRate) }),
      })),
      items: productRows.map((r) => ({
        productId: r.line.productId,
        quantity: r.quantity,
        ...(r.line.lockedPrice !== undefined && { unitPrice: r.line.lockedPrice }),
        ...(r.line.lockedVatRate !== undefined && { vatRate: r.line.lockedVatRate }),
      })),
    })
  }

  const toggleStamp = (id: string, checked: boolean) =>
    patch({ stampIds: checked ? [...values.stampIds, id] : values.stampIds.filter((s) => s !== id) })

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Broj, kupac i datumi</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <FormField id="invoice-client" label="Kupac *" className="sm:col-span-2 lg:col-span-3">
            <div className="flex gap-2">
              <Select value={values.clientId} onValueChange={(clientId) => patch({ clientId })}>
                <SelectTrigger id="invoice-client" className="w-full">
                  <SelectValue placeholder={clients.length ? 'Izaberite kupca' : 'Nema kupaca – dodajte novog'} />
                </SelectTrigger>
                <SelectContent>
                  {clients.map((client) => (
                    <SelectItem key={client._id} value={client._id}>
                      {client.name}
                      {client.city && <span className="text-muted-foreground"> · {client.city}</span>}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <ClientDialog
                companyId={company._id}
                onSaved={(client) => patch({ clientId: client._id })}
                trigger={
                  <Button type="button" variant="outline" className="shrink-0">
                    <UserPlus />
                    Novi kupac
                  </Button>
                }
              />
            </div>
          </FormField>

          <FormField
            id="invoice-sequence"
            label="Broj fakture"
            hint={
              isEdit
                ? 'Promjena broja ili godine ne mijenja ostale fakture.'
                : 'Godina se uzima iz datuma izdavanja, a možete je i sami upisati. Sljedeća faktura dobija sljedeći broj.'
            }
          >
            <div className="flex items-center gap-1.5">
              {company.invoicePrefix && <span className="text-sm text-muted-foreground">{company.invoicePrefix}</span>}
              <Input
                id="invoice-sequence"
                type="number"
                inputMode="numeric"
                min={1}
                step={1}
                max={999999}
                placeholder={nextNumber.isLoading ? '…' : 'automatski'}
                value={sequence}
                onChange={(e) => {
                  setSequenceTouched(true)
                  patch({ sequence: e.target.value })
                }}
              />
              <span className="text-sm text-muted-foreground">/</span>
              <Input
                id="invoice-number-year"
                aria-label="Godina u broju fakture"
                type="number"
                inputMode="numeric"
                min={2000}
                max={2100}
                step={1}
                className="w-24 shrink-0"
                value={numberYear}
                onChange={(e) => {
                  setYearTouched(true)
                  patch({ numberYear: e.target.value })
                }}
              />
            </div>
          </FormField>
          <FormField id="invoice-issueDate" label="Datum izdavanja *">
            <Input
              id="invoice-issueDate"
              type="date"
              required
              value={values.issueDate}
              onChange={(e) => {
                const issueDate = e.target.value
                patch(dueTouched || !issueDate ? { issueDate } : { issueDate, dueDate: addDays(issueDate, company.paymentTermDays) })
              }}
            />
          </FormField>
          <FormField id="invoice-serviceDate" label="Datum prometa od">
            <Input id="invoice-serviceDate" type="date" value={values.serviceDate} onChange={(e) => patch({ serviceDate: e.target.value })} />
          </FormField>
          <FormField id="invoice-serviceDateTo" label="Datum prometa do">
            <Input
              id="invoice-serviceDateTo"
              type="date"
              min={values.serviceDate || undefined}
              disabled={!values.serviceDate}
              value={values.serviceDateTo}
              onChange={(e) => patch({ serviceDateTo: e.target.value })}
            />
          </FormField>
          <FormField id="invoice-dueDate" label="Rok plaćanja">
            <Input
              id="invoice-dueDate"
              type="date"
              value={values.dueDate}
              onChange={(e) => {
                setDueTouched(true)
                patch({ dueDate: e.target.value })
              }}
            />
          </FormField>
          <FormField id="invoice-place" label="Mjesto izdavanja">
            <Input id="invoice-place" maxLength={100} value={values.placeOfIssue} onChange={(e) => patch({ placeOfIssue: e.target.value })} />
          </FormField>
          <FormField id="invoice-placeOfWork" label="Mjesto rada">
            <Input id="invoice-placeOfWork" maxLength={100} value={values.placeOfWork} onChange={(e) => patch({ placeOfWork: e.target.value })} />
          </FormField>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Stavke</CardTitle>
          <CardDescription>
            Cijene su bez PDV-a, u valuti {company.currency}. Iznosi se računaju automatski.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {products.length === 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed p-4 text-sm">
              <p className="text-muted-foreground">Ova firma još nema proizvoda. Možete dodati dodatne stavke ispod ili prvo napraviti proizvode.</p>
              <Button asChild variant="outline" size="sm">
                <Link to={`/companies/${company._id}/products`}>Dodaj proizvode</Link>
              </Button>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto rounded-lg border">
                <Table className="min-w-[860px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[30%]">Proizvod</TableHead>
                      <TableHead className="w-24">Količina</TableHead>
                      <TableHead className="text-right">Cijena / jed.</TableHead>
                      <TableHead className="text-right">Iznos bez PDV</TableHead>
                      <TableHead className="text-right">PDV %</TableHead>
                      <TableHead className="text-right">Iznos PDV</TableHead>
                      <TableHead className="text-right">Ukupno</TableHead>
                      <TableHead className="w-10" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map(({ line, product, unitPrice, vatRate, netAmount, vatAmount, totalAmount }) => (
                      <TableRow key={line.key}>
                        <TableCell>
                          <Select
                            value={product ? line.productId : ''}
                            onValueChange={(productId) =>
                              patchLine(line.key, { productId, lockedPrice: undefined, lockedVatRate: undefined, storedName: undefined })
                            }
                          >
                            <SelectTrigger className="w-full" aria-label="Proizvod">
                              <SelectValue placeholder={line.storedName ? `${line.storedName} (obrisan)` : 'Izaberite proizvod'} />
                            </SelectTrigger>
                            <SelectContent>
                              {productGroups.length === 1 && productGroups[0]!.key === 'none'
                                ? products.map((p) => (
                                    <SelectItem key={p._id} value={p._id}>
                                      {p.name}
                                    </SelectItem>
                                  ))
                                : productGroups.map((group) => (
                                    <SelectGroup key={group.key}>
                                      <SelectLabel className="flex items-center gap-1.5">
                                        <CategoryDot category={group.category} className="size-2" />
                                        {group.category?.name ?? UNCATEGORIZED_LABEL}
                                      </SelectLabel>
                                      {group.items.map((p) => (
                                        <SelectItem key={p._id} value={p._id}>
                                          {p.name}
                                        </SelectItem>
                                      ))}
                                    </SelectGroup>
                                  ))}
                            </SelectContent>
                          </Select>
                          {!product && line.storedName && (
                            <p className="mt-1 flex items-center gap-1 text-xs text-destructive">
                              <AlertTriangle className="size-3" /> Proizvod je obrisan – izaberite zamjenu
                            </p>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1.5">
                            <Input
                              type="number"
                              min="0.001"
                              step="any"
                              aria-label="Količina"
                              className="w-20"
                              value={line.quantity}
                              onChange={(e) => patchLine(line.key, { quantity: e.target.value })}
                            />
                            {product && <span className="text-xs text-muted-foreground">{product.unit}</span>}
                          </div>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{product ? formatMoney(unitPrice) : '—'}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatMoney(netAmount)}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatNumber(vatRate)}%</TableCell>
                        <TableCell className="text-right tabular-nums">{formatMoney(vatAmount)}</TableCell>
                        <TableCell className="text-right font-medium tabular-nums">{formatMoney(totalAmount)}</TableCell>
                        <TableCell>
                          <Button
                            type="button"
                            size="icon-sm"
                            variant="ghost"
                            aria-label="Ukloni stavku"
                            disabled={values.lines.length === 1 && values.customLines.length === 0}
                            onClick={() => patch({ lines: values.lines.filter((l) => l.key !== line.key) })}
                          >
                            <Trash2 />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={() => patch({ lines: [...values.lines, newLine()] })}>
                <Plus />
                Dodaj proizvod
              </Button>
            </>
          )}

          <div className="space-y-3 border-t pt-4">
            <div>
              <h3 className="text-sm font-semibold">Dodatne stavke</h3>
              <p className="text-xs text-muted-foreground">
                Slobodan opis i iznos bez biranja proizvoda – npr. paušal, putni troškovi, popust na uslugu. Iznos je bez PDV-a.
              </p>
            </div>

            {customRows.map(({ line, vatAmount, totalAmount }, index) => (
              <div key={line.key} className="grid grid-cols-2 gap-3 rounded-lg border bg-muted/20 p-3 sm:grid-cols-12 sm:items-start">
                <div className="col-span-2 grid gap-2 sm:col-span-6">
                  <Input
                    aria-label={`Naziv dodatne stavke ${index + 1}`}
                    placeholder="Naziv, npr. Paušal za mjesec decembar"
                    maxLength={200}
                    value={line.name}
                    onChange={(e) => patchCustom(line.key, { name: e.target.value })}
                  />
                  <Textarea
                    aria-label={`Opis dodatne stavke ${index + 1}`}
                    placeholder="Opis (opciono) – ispisuje se ispod naziva"
                    rows={1}
                    maxLength={1000}
                    className="min-h-9 resize-y"
                    value={line.description}
                    onChange={(e) => patchCustom(line.key, { description: e.target.value })}
                  />
                </div>
                <div className="grid gap-1 sm:col-span-2">
                  <Label htmlFor={`custom-amount-${line.key}`} className="text-xs text-muted-foreground">
                    Iznos ({company.currency})
                  </Label>
                  <Input
                    id={`custom-amount-${line.key}`}
                    type="number"
                    min={0}
                    step="0.01"
                    inputMode="decimal"
                    placeholder="0,00"
                    value={line.amount}
                    onChange={(e) => patchCustom(line.key, { amount: e.target.value })}
                  />
                </div>
                <div className="grid gap-1 sm:col-span-2">
                  <Label htmlFor={`custom-vat-${line.key}`} className="text-xs text-muted-foreground">
                    PDV %
                  </Label>
                  <Input
                    id={`custom-vat-${line.key}`}
                    type="number"
                    min={0}
                    max={100}
                    step="0.01"
                    placeholder={String(company.vatRate)}
                    value={line.vatRate}
                    onChange={(e) => patchCustom(line.key, { vatRate: e.target.value })}
                  />
                </div>
                <div className="col-span-2 flex items-start justify-between gap-2 sm:col-span-2 sm:flex-col sm:items-end">
                  <div className="text-right text-sm sm:pt-5">
                    <p className="font-medium tabular-nums">{formatMoney(totalAmount)}</p>
                    <p className="text-xs text-muted-foreground tabular-nums">PDV {formatMoney(vatAmount)}</p>
                  </div>
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    aria-label={`Ukloni dodatnu stavku ${index + 1}`}
                    onClick={() => patch({ customLines: values.customLines.filter((l) => l.key !== line.key) })}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </div>
            ))}

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => patch({ customLines: [...values.customLines, newCustomLine()] })}
            >
              <Plus />
              Dodaj dodatnu stavku
            </Button>
          </div>

          <InvoiceTotals
            items={allRows}
            subtotal={subtotal}
            vatTotal={vatTotal}
            total={round2(subtotal + vatTotal)}
            currency={company.currency}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Napomena, potpis i pečati</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-6 lg:grid-cols-2">
          <div className="grid content-start gap-4">
            <FormField id="invoice-notes" label="Napomena">
              <Textarea id="invoice-notes" rows={4} maxLength={2000} value={values.notes} onChange={(e) => patch({ notes: e.target.value })} />
            </FormField>
            <FormField id="invoice-issuedBy" label="Fakturu izdao">
              <Input
                id="invoice-issuedBy"
                maxLength={100}
                placeholder="Ime i prezime"
                value={values.issuedBy}
                onChange={(e) => patch({ issuedBy: e.target.value })}
              />
            </FormField>
          </div>
          <div className="grid content-start gap-2">
            <Label>Pečati na dnu fakture</Label>
            {company.stamps.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Firma nema pečata.{' '}
                <Link to={`/companies/${company._id}/settings`} className="underline underline-offset-4">
                  Dodajte ih u podešavanjima.
                </Link>
              </p>
            ) : (
              <div className="flex flex-wrap gap-3">
                {company.stamps.map((stamp) => {
                  const id = `stamp-${stamp._id}`
                  const checked = values.stampIds.includes(stamp._id)
                  return (
                    <label
                      key={stamp._id}
                      htmlFor={id}
                      className="flex w-32 cursor-pointer flex-col items-center gap-2 rounded-lg border p-2 has-data-[state=checked]:border-primary"
                    >
                      <img src={stamp.url} alt="" className="h-16 object-contain" />
                      <span className="flex items-center gap-1.5 text-xs">
                        <Checkbox id={id} checked={checked} onCheckedChange={(v) => toggleStamp(stamp._id, v === true)} />
                        <span className="truncate">{stamp.name}</span>
                      </span>
                    </label>
                  )
                })}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end gap-2">
        <Button type="submit" size="lg" disabled={isSubmitting || products.length === 0}>
          {isSubmitting && <Loader2 className="animate-spin" />}
          {isEdit ? 'Sačuvaj izmjene' : 'Kreiraj fakturu'}
        </Button>
      </div>
    </form>
  )
}
