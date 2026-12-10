"use client"

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { formatPrice } from "@/lib/format"

export type OrderChartPoint = {
  key: string
  label: string
  orderCount: number
  revenueCents: number
}

const ordersConfig = {
  orderCount: { label: "Заказы", color: "var(--chart-1)" },
} satisfies ChartConfig

const revenueConfig = {
  revenue: { label: "Выручка", color: "var(--chart-2)" },
} satisfies ChartConfig

function MetricRow({ label, value }: { label: string; value: string }) {
  return <div className="flex w-full items-baseline justify-between gap-4 whitespace-nowrap">
    <span className="text-muted-foreground">{label}</span>
    <strong className="tabular-nums text-foreground">{value}</strong>
  </div>
}

export function OrderAnalyticsChart({ data }: { data: OrderChartPoint[] }) {
  const chartData = data.map((point) => ({ ...point, revenue: point.revenueCents / 100 }))
  const tickInterval = Math.max(0, Math.ceil(chartData.length / 10) - 1)

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Количество заказов</CardTitle>
          <CardDescription>Заказы по выбранному периоду</CardDescription>
        </CardHeader>
        <CardContent>
          <ChartContainer config={ordersConfig} className="h-[280px] w-full">
            <BarChart accessibilityLayer data={chartData} margin={{ left: 0, right: 8, top: 12, bottom: 0 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} interval={tickInterval} />
              <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={36} />
              <ChartTooltip content={<ChartTooltipContent formatter={(value) => <MetricRow label="Заказы" value={String(value)} />} />} />
              <Bar dataKey="orderCount" fill="var(--color-orderCount)" radius={4} />
            </BarChart>
          </ChartContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Выручка</CardTitle>
          <CardDescription>Сумма заказов, включая стоимость доставки</CardDescription>
        </CardHeader>
        <CardContent>
          <ChartContainer config={revenueConfig} className="h-[280px] w-full">
            <BarChart accessibilityLayer data={chartData} margin={{ left: 0, right: 8, top: 12, bottom: 0 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} interval={tickInterval} />
              <YAxis tickLine={false} axisLine={false} width={58} tickFormatter={(value) => new Intl.NumberFormat("ru-RU", { notation: "compact", maximumFractionDigits: 1 }).format(Number(value))} />
              <ChartTooltip content={<ChartTooltipContent formatter={(value) => <MetricRow label="Выручка" value={formatPrice(Number(value))} />} />} />
              <Bar dataKey="revenue" fill="var(--color-revenue)" radius={4} />
            </BarChart>
          </ChartContainer>
        </CardContent>
      </Card>
    </div>
  )
}
