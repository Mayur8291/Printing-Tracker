import { useCallback, useEffect, useMemo, useState } from "react";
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
import { supabase } from "./supabaseClient";
import { subscribePostgresChanges } from "./realtimeUtils";

function placedLabel(value) {
  if (!value) return "—";
  const date = new Date(value);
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

function named(value) {
  if (value == null) return "";
  if (typeof value === "string" || typeof value === "number") return String(value).trim();
  if (typeof value === "object") {
    return String(value.name ?? value.full_name ?? value.coordinator_name ?? "").trim();
  }
  return "";
}

function customerRecord(order) {
  const customer = order?.customer;
  return customer && typeof customer === "object" ? customer : {};
}

function customerName(order) {
  const customer = customerRecord(order);
  return named(customer.name) || named(customer.customer_name);
}

function coordinatorName(order) {
  const fromPersona = named(order?.coordinator_name);
  if (fromPersona) return fromPersona;
  const customer = customerRecord(order);
  return (
    named(customer.coordinator_name) ||
    named(customer.sales_coordinator) ||
    named(customer.coordinator) ||
    named(customer.kam)
  );
}

function customerLabel(order) {
  return named(order?.customer_name) || customerName(order);
}

function missingReceptionLookup(error) {
  const message = String(error?.message || error?.details || "");
  return /reception_app_orders|schema cache|Could not find the function/i.test(message);
}

function orderCode(order) {
  return String(order?.order_code || order?.id || "").trim();
}

export default function ReceptionPanel() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const loadOrders = useCallback(async (opts) => {
    const silent = opts?.silent === true;
    if (!silent) setLoading(true);
    try {
      const lookedUp = await supabase.rpc("reception_app_orders");
      if (!lookedUp.error) {
        setOrders(lookedUp.data ?? []);
        setError("");
        return;
      }
      if (!missingReceptionLookup(lookedUp.error)) throw lookedUp.error;

      const { data, error: loadError } = await supabase
        .from("scott_orders")
        .select("id, order_code, customer, created_at")
        .order("created_at", { ascending: false })
        .limit(500);
      if (loadError) throw loadError;
      setOrders(data ?? []);
      setError("");
    } catch (loadError) {
      console.warn("Reception app orders load", loadError);
      setError(loadError?.message || "Could not load app orders.");
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    return subscribePostgresChanges({
      channelName: "reception-app-orders-live",
      tables: ["scott_orders"],
      onEvent: () => {
        void loadOrders({ silent: true });
      }
    });
  }, [loadOrders]);

  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return orders;
    return orders.filter((order) =>
      [orderCode(order), customerLabel(order), coordinatorName(order)]
        .join(" ")
        .toLowerCase()
        .includes(needle)
    );
  }, [orders, search]);

  return (
    <Card>
      <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <CardTitle>Reception</CardTitle>
          <CardDescription>Orders placed through the app Order API, newest first.</CardDescription>
        </div>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Order id, customer, or coordinator"
            aria-label="Search app orders"
            className="sm:w-72"
          />
          <Button type="button" variant="outline" onClick={() => loadOrders()} disabled={loading}>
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
        ) : error ? (
          <p className="text-sm text-destructive">{error}</p>
        ) : rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {search.trim() ? "No app orders match that search." : "No app orders yet."}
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
                    <TableCell className="font-medium">{orderCode(order) || "—"}</TableCell>
                    <TableCell>{customerLabel(order) || "—"}</TableCell>
                    <TableCell>{coordinatorName(order) || "—"}</TableCell>
                    <TableCell className="whitespace-nowrap">{placedLabel(order.created_at)}</TableCell>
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
