import { useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@/components/ui/table";
import { filterOrdersBySearch, filterPrintingTabOrders } from "./orderTabUtils";

function placedLabel(order) {
  const raw = order?.created_at || order?.order_date;
  if (!raw) return "—";
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  });
}

export default function ReceptionPanel({ orders = [], loading = false, onRefresh }) {
  const [search, setSearch] = useState("");
  const rows = useMemo(() => {
    const placed = filterPrintingTabOrders(orders).slice().sort((a, b) => {
      const left = new Date(a.created_at || 0).getTime();
      const right = new Date(b.created_at || 0).getTime();
      return right - left;
    });
    return filterOrdersBySearch(placed, search);
  }, [orders, search]);

  return (
    <Card>
      <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <CardTitle>Reception</CardTitle>
          <CardDescription>Orders placed in the app, newest first.</CardDescription>
        </div>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Order id, customer, or coordinator"
            aria-label="Search placed orders"
            className="sm:w-72"
          />
          <Button type="button" variant="outline" onClick={() => onRefresh?.()} disabled={loading}>
            <RefreshCw />
            Refresh
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="space-y-2" aria-busy="true">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {search.trim() ? "No placed orders match that search." : "No orders placed yet."}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order id</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Coordinator</TableHead>
                  <TableHead>Placed</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((order) => (
                  <TableRow key={order.id}>
                    <TableCell className="font-medium">{order.order_id || "—"}</TableCell>
                    <TableCell>{order.customer_name?.trim() || "—"}</TableCell>
                    <TableCell>{order.coordinator_name?.trim() || "—"}</TableCell>
                    <TableCell className="whitespace-nowrap">{placedLabel(order)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
