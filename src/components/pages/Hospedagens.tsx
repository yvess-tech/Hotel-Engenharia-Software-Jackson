import { useEffect, useMemo, useState } from "react"
import {
  Alert,
  Badge,
  Btn,
  Card,
  FormActions,
  FormGrid,
  FullCol,
  Input,
  Modal,
  PageHeader,
  ResponsibleSelect,
  SectionTitle,
  Select,
  Table,
  Textarea,
} from "../ui"
import {
  countNights,
  formatMoney,
  OPERATIONAL_SERVICES,
  useHotelOperations,
} from "../HotelOperationsContext"

export default function Hospedagens() {
  const {
    stays,
    reservations,
    rooms,
    clients,
    consumptions,
    receipts,
    invoices,
    products,
    transferStayRoom,
    recordConsumption,
    reverseConsumption,
  } = useHotelOperations()
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [query, setQuery] = useState("")
  const [modal, setModal] =
    useState<"manage" | "transfer" | "consumption" | "reverse" | null>(null)
  const [transfer, setTransfer] = useState({
    roomId: "",
    reason: "",
    responsible: "Recepção",
  })
  const [consumption, setConsumption] = useState({
    service: "Room Service",
    category: "Serviço" as "Produto" | "Serviço",
    productId: "",
    quantity: "1",
    unitPrice: "0",
    description: "",
    responsible: "Recepção",
  })
  const [reverse, setReverse] = useState({
    id: 0,
    reason: "",
    responsible: "Recepção",
  })
  const [message, setMessage] = useState("")
  useEffect(() => {
    const stayId = Number(window.sessionStorage.getItem("hotel-open-stay"))
    if (!stayId) return
    window.sessionStorage.removeItem("hotel-open-stay")
    setSelectedId(stayId)
    setModal("manage")
    setMessage(
      "Check-in concluído. A hospedagem está pronta para gerenciamento.",
    )
  }, [])
  const selected = stays.find((item) => item.id === selectedId)
  const reservation = selected
    ? reservations.find((item) => item.id === selected.reservationId)
    : undefined
  const invoice = selected
    ? invoices.find((item) => item.stayId === selected.id)
    : undefined
  const room = selected
    ? rooms.find((item) => item.id === selected.roomId)
    : undefined
  const filtered = useMemo(
    () =>
      stays.filter((stay) => {
        const targetReservation = reservations.find(
          (item) => item.id === stay.reservationId,
        )
        const targetClient = clients.find((item) => item.id === stay.clientId)
        const targetRoom = rooms.find((item) => item.id === stay.roomId)
        const term = query.trim().toLowerCase()
        return (
          !term ||
          `${stay.code} ${stay.guest} ${targetClient?.cpf ?? ""} ${targetRoom?.number ?? ""} ${stay.status}`
            .toLowerCase()
            .includes(term)
        )
      }),
    [stays, reservations, clients, rooms, query],
  )
  const selectedConsumptions = selected
    ? consumptions.filter((item) => item.stayId === selected.id)
    : []

  const stayHistory = (selected?.history ?? []).filter(
    (entry) => entry.type !== "Consumo" && entry.type !== "Estorno de consumo",
  )

  const packageBenefits = reservation?.packageSnapshot?.structuredBenefits ?? []
  const received = reservation
    ? receipts
        .filter(
          (item) =>
            item.reservationId === reservation.id &&
            item.status === "Confirmado",
        )
        .reduce((total, item) => total + item.value, 0)
    : 0
  const availableRooms =
    selected && reservation
      ? rooms.filter(
          (item) =>
            item.id !== selected.roomId &&
            item.capacity >= reservation.guests &&
            item.occupancyStatus === "Livre" &&
            item.cleaningStatus === "Limpo" &&
            item.maintenanceStatus === "Disponível",
        )
      : []
  const selectedProduct = products.find(
    (item) => item.id === Number(consumption.productId),
  )

  const manage = (id: number) => {
    setSelectedId(id)
    setModal("manage")
    setMessage("")
  }
  const saveTransfer = () => {
    if (!selected) return
    const result = transferStayRoom(
      selected.id,
      Number(transfer.roomId),
      transfer.reason,
      transfer.responsible,
    )
    if (!result.ok)
      return setMessage(result.error ?? "Não foi possível transferir.")
    setModal("manage")
    setMessage(
      "Quarto transferido. O quarto anterior foi encaminhado para limpeza.",
    )
  }
  const saveConsumption = () => {
    if (!selected || !reservation) return
    const result = recordConsumption({
      stayId: selected.id,
      reservationId: reservation.id,
      productId:
        consumption.category === "Produto"
          ? Number(consumption.productId)
          : undefined,
      service: selectedProduct?.name ?? consumption.service,
      serviceCode:
        consumption.category === "Serviço" ? consumption.service : undefined,
      category: consumption.category,
      description: consumption.description,
      quantity: Number(consumption.quantity),
      unitPrice: Number(consumption.unitPrice),
      value: Number(consumption.quantity) * Number(consumption.unitPrice),
      responsible: consumption.responsible,
      includedInPackage: false,
    })
    if (!result.ok)
      return setMessage(result.error ?? "Não foi possível lançar.")
    setModal("manage")
    setMessage("Consumo lançado e fatura atualizada.")
  }
  const saveReverse = () => {
    const result = reverseConsumption(
      reverse.id,
      reverse.reason,
      reverse.responsible,
    )
    if (!result.ok)
      return setMessage(result.error ?? "Não foi possível estornar.")
    setModal("manage")
    setMessage("Estorno registrado e fatura recalculada.")
  }

  return (
    <div className="ops-page">
      <PageHeader title="Hospedagens" />
      <Alert type="info">
        Gerencie a estadia ativa: quarto, consumos, valores e histórico
        operacional.
      </Alert>
      <Card>
        <div className="ops-filters">
          <div className="ops-filter-search">
            <Input
              label="Buscar por hóspede, CPF, quarto, código ou situação"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
        </div>
        <Table
          headers={[
            "Hospedagem",
            "Hóspede",
            "Quarto",
            "Check-in",
            "Saída prevista",
            "Hóspedes",
            "Situação",
            "Acumulado",
            "Recebido",
            "Saldo",
            "Ação",
          ]}
          rows={filtered.map((stay) => {
            const itemReservation = reservations.find(
              (item) => item.id === stay.reservationId,
            )
            const itemRoom = rooms.find((item) => item.id === stay.roomId)
            const itemInvoice = invoices.find((item) => item.stayId === stay.id)
            const itemReceived = receipts
              .filter(
                (item) =>
                  item.reservationId === stay.reservationId &&
                  item.status === "Confirmado",
              )
              .reduce((total, item) => total + item.value, 0)
            return [
              stay.code,
              stay.guest,
              `${itemRoom?.number ?? "—"} · ${itemRoom?.category ?? "—"}`,
              new Date(stay.checkedInAt).toLocaleString("pt-BR"),
              stay.expectedExit,
              String(itemReservation?.guests ?? 0),
              <Badge label={stay.status} />,
              formatMoney(itemInvoice?.total ?? 0),
              formatMoney(itemReceived),
              formatMoney(
                Math.max(0, (itemInvoice?.total ?? 0) - itemReceived),
              ),
              <Btn small onClick={() => manage(stay.id)}>
                Gerenciar hospedagem
              </Btn>,
            ]
          })}
        />
      </Card>
      {modal === "manage" && selected && reservation && (
        <Modal
          wide
          title={`Hospedagem ${selected.code}`}
          description="Acompanhe os dados da estadia, lançamentos e movimentações do quarto."
          className="stay-management-dialog"
          onClose={() => setModal(null)}
        >
          {message && (
            <Alert type={message.includes("Não") ? "error" : "success"}>
              {message}
            </Alert>
          )}
          <SectionTitle>Visão geral</SectionTitle>
          <div className="summary-grid">
            <Info label="Responsável" value={selected.guest} />
            <Info
              label="Acompanhantes"
              value={selected.companions.filter(Boolean).join(", ") || "Nenhum"}
            />
            <Info label="Origem" value={selected.origin ?? "Reserva"} />
            <Info label="Situação" value={selected.status} />
            <Info
              label="Entrada"
              value={new Date(selected.checkedInAt).toLocaleString("pt-BR")}
            />
            <Info label="Saída prevista" value={selected.expectedExit} />
            <Info
              label="Pacote"
              value={reservation.packageSnapshot?.name ?? "Tarifa convencional"}
            />
          </div>
          <SectionTitle>Financeiro</SectionTitle>
          <div className="summary-grid">
            <Info label="Base" value={formatMoney(invoice?.baseValue ?? 0)} />
            <Info
              label="Extras"
              value={formatMoney(invoice?.extrasValue ?? 0)}
            />
            <Info label="Recebido" value={formatMoney(received)} />
            <Info
              label="Saldo"
              value={formatMoney(Math.max(0, (invoice?.total ?? 0) - received))}
            />
          </div>
          {packageBenefits.length > 0 && (
            <>
              <SectionTitle>Benefícios do pacote</SectionTitle>
              <Table
                headers={[
                  "Benefício",
                  "Cota",
                  "Utilizado",
                  "Saldo",
                  "Excedente",
                  "Cobrado",
                ]}
                rows={packageBenefits.map((benefit) => {
                  const related = selectedConsumptions.filter(
                    (item) =>
                      item.benefitId === benefit.id &&
                      item.status !== "Estornado",
                  )
                  const used = related.reduce(
                    (total, item) => total + (item.benefitCoveredQuantity ?? 0),
                    0,
                  )
                  const excess = related.reduce(
                    (total, item) => total + (item.excessQuantity ?? 0),
                    0,
                  )
                  const charged = related.reduce(
                    (total, item) => total + item.value,
                    0,
                  )
                  const contractedLimit =
                    benefit.quantityIncluded *
                    (benefit.limitType === "Por diária"
                      ? countNights(reservation.entry, reservation.exit)
                      : 1)
                  return [
                    benefit.label,
                    `${benefit.quantityIncluded} ${benefit.unit} · ${benefit.limitType}`,
                    String(used),
                    String(Math.max(0, contractedLimit - used)),
                    String(excess),
                    formatMoney(charged),
                  ]
                })}
              />
            </>
          )}
          <Table
            headers={["Recebimento", "Data", "Forma", "Valor", "Responsável"]}
            rows={receipts
              .filter((item) => item.reservationId === reservation.id)
              .map((item) => [
                item.code,
                item.date,
                item.method,
                formatMoney(item.value),
                item.responsible ?? "—",
              ])}
          />
          <section
            className="stay-consumptions"
            aria-labelledby="stay-consumptions-title"
          >
            <div className="stay-section-heading">
              <h3 id="stay-consumptions-title" className="section-title">
                Consumos
              </h3>
              <Btn
                small
                variant="secondary"
                onClick={() =>
                  window.dispatchEvent(
                    new CustomEvent("hotel:open-consumptions", {
                      detail: selected.id,
                    }),
                  )
                }
              >
                Ir para Consumos
              </Btn>
            </div>
            <Table
              caption="Consumos da hospedagem"
              headers={["Item", "Qtd.", "Valor cobrado", "Situação", "Ação"]}
              columnAlignments={["left", "center", "right", "left", "right"]}
              emptyMessage="Nenhum consumo lançado."
              rows={selectedConsumptions.map((item) => [
                <div className="stay-consumption-cell">
                  <strong>{item.service}</strong>
                  {item.description && item.description !== item.service && (
                    <span>{item.description}</span>
                  )}
                  <span>
                    {item.category ?? "Serviço"} ·{" "}
                    <time dateTime={item.createdAt}>
                      {new Date(item.createdAt).toLocaleString("pt-BR", {
                        dateStyle: "short",

                        timeStyle: "short",
                      })}
                    </time>
                  </span>
                </div>,

                String(item.quantity ?? 1),

                formatMoney(item.value),

                <div className="stay-consumption-cell">
                  <Badge
                    label={
                      item.status === "Estornado" ? "Cancelado" : "Lançado"
                    }
                  />
                  {item.reversalReason && <span>{item.reversalReason}</span>}
                </div>,

                item.status !== "Estornado" && selected.status === "Ativa" ? (
                  <Btn
                    small
                    variant="danger"
                    confirmAction={false}
                    ariaLabel={`Cancelar consumo de ${item.service}`}
                    onClick={() => {
                      setMessage("")

                      setReverse({
                        id: item.id,
                        reason: "",
                        responsible: "Recepção",
                      })

                      setModal("reverse")
                    }}
                  >
                    Cancelar
                  </Btn>
                ) : (
                  "—"
                ),
              ])}
            />
          </section>
          <section
            className="stay-room-history"
            aria-labelledby="stay-room-history-title"
          >
            <div className="stay-section-heading">
              <h3 id="stay-room-history-title" className="section-title">
                {stayHistory.length > 0 ? "Quarto e histórico" : "Quarto"}
              </h3>
              <Btn
                small
                variant="secondary"
                onClick={() =>
                  window.dispatchEvent(
                    new CustomEvent("hotel:open-room-map", {
                      detail: selected.id,
                    }),
                  )
                }
              >
                Trocar quarto no mapa
              </Btn>
            </div>
            <div className="summary-grid stay-room-summary">
              <Info
                label="Quarto atual"
                value={room ? `${room.number} · ${room.category}` : "—"}
              />
              <Info
                label="Capacidade"
                value={`${room?.capacity ?? 0} hóspedes`}
              />
            </div>
            {stayHistory.length > 0 && (
              <div
                className="stay-timeline"
                aria-label="Histórico de movimentações"
              >
                {stayHistory.map((entry) => (
                  <article
                    className="stay-timeline-item"
                    key={`${entry.at}-${entry.type}`}
                  >
                    <span className="stay-timeline-marker" aria-hidden="true" />
                    <div className="stay-timeline-content">
                      <div className="stay-timeline-meta">
                        <strong>{entry.type}</strong>
                        <time dateTime={entry.at}>
                          {new Date(entry.at).toLocaleString("pt-BR")}
                        </time>
                      </div>
                      <p>{entry.description}</p>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
          <FormActions>
            <Btn variant="ghost" onClick={() => setModal(null)}>
              Fechar
            </Btn>
            <Btn
              onClick={() =>
                window.dispatchEvent(
                  new CustomEvent("hotel:open-checkout", {
                    detail: reservation.id,
                  }),
                )
              }
            >
              Realizar check-out
            </Btn>
          </FormActions>
        </Modal>
      )}
      {modal === "transfer" && selected && (
        <Modal
          title="Trocar quarto"
          onClose={() => setModal("manage")}
          footer={
            <>
              <FormActions>
                <Btn variant="ghost" onClick={() => setModal("manage")}>
                  Cancelar
                </Btn>
                <Btn
                  disabled={!transfer.roomId || !transfer.reason.trim()}
                  onClick={saveTransfer}
                >
                  Confirmar transferência
                </Btn>
              </FormActions>
            </>
          }
          intent="create"
          size="md"
          description="Selecione a nova acomodação e registre o motivo e o responsável pela transferência."
        >
          <Alert type="info">
            Fatura, pagamentos, consumos e pacote serão preservados. O quarto
            anterior ficará sujo para limpeza.
          </Alert>
          <FormGrid cols={1}>
            <Input label="Quarto atual" value={room?.number ?? ""} readOnly />
            <Select
              label="Novo quarto disponível"
              value={transfer.roomId}
              onChange={(event) =>
                setTransfer({ ...transfer, roomId: event.target.value })
              }
            >
              <option value="">Selecione</option>
              {availableRooms.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.number} · {item.category} · capacidade {item.capacity}
                </option>
              ))}
            </Select>
            <ResponsibleSelect
              value={transfer.responsible}
              onChange={(responsible) =>
                setTransfer({ ...transfer, responsible })
              }
            />
            <Textarea
              label="Motivo da transferência *"
              value={transfer.reason}
              onChange={(event) =>
                setTransfer({ ...transfer, reason: event.target.value })
              }
            />
          </FormGrid>
        </Modal>
      )}
      {modal === "consumption" && (
        <Modal
          wide
          title={`Registrar consumo — ${selected?.code ?? ""}`}
          onClose={() => setModal("manage")}
          footer={
            <>
              <FormActions>
                <Btn variant="ghost" onClick={() => setModal("manage")}>
                  Cancelar
                </Btn>
                <Btn
                  disabled={
                    (consumption.category === "Produto" && !selectedProduct) ||
                    Number(consumption.quantity) <= 0 ||
                    Number(consumption.unitPrice) < 0
                  }
                  onClick={saveConsumption}
                >
                  Registrar{" "}
                  {formatMoney(
                    Number(consumption.quantity) *
                      Number(consumption.unitPrice),
                  )}
                </Btn>
              </FormActions>
            </>
          }
          intent="create"
          size="lg"
          description="Selecione o produto ou serviço e confira os valores antes de registrar o consumo."
        >
          <Alert type="info">
            Produtos reduzem o estoque e atualizam a fatura. Serviços são
            lançados diretamente na hospedagem.
          </Alert>
          <FormGrid cols={2}>
            <Select
              label="Tipo"
              value={consumption.category}
              onChange={(event) =>
                setConsumption({
                  ...consumption,
                  category: event.target.value as "Produto" | "Serviço",
                  productId: "",
                  service:
                    event.target.value === "Serviço" ? "Room Service" : "",
                  unitPrice: "0",
                })
              }
            >
              <option>Serviço</option>
              <option value="Produto">Produto (frigobar / estoque)</option>
            </Select>
            {consumption.category === "Produto" ? (
              <Select
                label="Produto do frigobar / estoque *"
                value={consumption.productId}
                onChange={(event) => {
                  const product = products.find(
                    (item) => item.id === Number(event.target.value),
                  )
                  setConsumption({
                    ...consumption,
                    productId: event.target.value,
                    service: product?.name ?? "",
                    unitPrice: String(product?.unitPrice ?? 0),
                  })
                }}
              >
                <option value="">Selecione</option>
                {products
                  .filter((item) => item.status === "Ativo")
                  .map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} · disponível {item.quantity} {item.unit}
                    </option>
                  ))}
              </Select>
            ) : (
              <Select
                label="Serviço *"
                value={consumption.service}
                onChange={(event) =>
                  setConsumption({
                    ...consumption,
                    service: event.target.value,
                  })
                }
              >
                {OPERATIONAL_SERVICES.map((service) => (
                  <option key={service}>{service}</option>
                ))}
              </Select>
            )}
            <Input
              label="Quantidade"
              type="number"
              min="1"
              value={consumption.quantity}
              onChange={(event) =>
                setConsumption({ ...consumption, quantity: event.target.value })
              }
            />
            <Input
              label="Valor unitário"
              type="number"
              min="0"
              step="0.01"
              value={consumption.unitPrice}
              onChange={(event) =>
                setConsumption({
                  ...consumption,
                  unitPrice: event.target.value,
                })
              }
              currency
            />
            <ResponsibleSelect
              value={consumption.responsible}
              onChange={(responsible) =>
                setConsumption({ ...consumption, responsible })
              }
            />
            <FullCol>
              <Textarea
                label="Descrição"
                value={consumption.description}
                onChange={(event) =>
                  setConsumption({
                    ...consumption,
                    description: event.target.value,
                  })
                }
              />
            </FullCol>
          </FormGrid>
          {selectedProduct && (
            <Alert type="info">
              Disponível: {selectedProduct.quantity} {selectedProduct.unit}.
              Total do lançamento:{" "}
              {formatMoney(
                Number(consumption.quantity) * Number(consumption.unitPrice),
              )}
              .
            </Alert>
          )}
        </Modal>
      )}
      {modal === "reverse" && (
        <Modal
          title="Cancelar consumo"
          onClose={() => {
            setMessage("")
            setModal("manage")
          }}
        >
          {message && <Alert type="error">{message}</Alert>}
          <Textarea
            label="Motivo *"
            value={reverse.reason}
            onChange={(event) =>
              setReverse({ ...reverse, reason: event.target.value })
            }
          />
          <ResponsibleSelect
            value={reverse.responsible}
            onChange={(responsible) => setReverse({ ...reverse, responsible })}
          />
          <FormActions>
            <Btn
              variant="ghost"
              onClick={() => {
                setMessage("")
                setModal("manage")
              }}
            >
              Voltar
            </Btn>
            <Btn
              variant="danger"
              confirmAction={false}
              disabled={!reverse.reason.trim()}
              onClick={saveReverse}
            >
              Confirmar cancelamento
            </Btn>
          </FormActions>
        </Modal>
      )}
    </div>
  )
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="summary-item">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  )
}
