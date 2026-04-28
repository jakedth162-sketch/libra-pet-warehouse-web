"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Boxes,
  Package,
  AlertTriangle,
  BarChart3,
  ArrowDownToLine,
  ArrowUpFromLine,
  ClipboardList,
  ArrowRightLeft,
  ClipboardCheck,
  TriangleAlert,
  History,
  LogOut,
  Search,
} from "lucide-react";

type Role = "admin" | "staff" | "sale";
type TabKey =
  | "dashboard"
  | "inventory"
  | "receive"
  | "issue"
  | "count"
  | "transfer"
  | "requests"
  | "defects"
  | "history";

type Profile = {
  id: string;
  email: string | null;
  full_name: string;
  role: Role;
};

type Warehouse = {
  id: string;
  code: string;
  name: string;
  location_text: string | null;
};

type Product = {
  id: string;
  sku: string | null;
  warehouse_code: string;
  name: string;
  product_type: string;
  category: string;
  image_url: string | null;
  min_stock: number;
};

type InventoryBalance = {
  id: string;
  warehouse_id: string;
  product_id: string;
  quantity: number;
};

type StockLocation = {
  id: string;
  warehouse_id: string;
  product_id: string;
  location_code: string;
};

type MovementRow = {
  id: string;
  movement_type: string;
  warehouse_id: string;
  product_id: string;
  request_id: string | null;
  quantity: number;
  issue_type: string | null;
  customer_name: string | null;
  order_code: string | null;
  unit_sale_price: number | null;
  estimated_revenue: number | null;
  note: string | null;
  created_at: string;
};

type DefectItem = {
  id: string;
  warehouse_id: string;
  product_id: string;
  quantity: number;
  reason: string | null;
  status: "waiting_return" | "liquidation" | "disposal";
  note: string | null;
  created_at: string;
};

type RequestRow = {
  id: string;
  request_code: string;
  request_type: "issue_request" | "restock_request";
  status:
    | "submitted"
    | "received"
    | "pending_admin"
    | "approved"
    | "rejected"
    | "completed"
    | "cancelled";
  product_id: string;
  warehouse_id: string;
  source_warehouse_id: string | null;
  destination_warehouse_id: string | null;
  quantity: number;
  issue_type: string | null;
  customer_name: string | null;
  order_code: string | null;
  note: string | null;
  resolution_note: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
};

function currency(value: number) {
  return new Intl.NumberFormat("vi-VN").format(value || 0);
}

function formatDateTime(value: string | null | undefined) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}

function roleLabel(role: Role) {
  if (role === "admin") return "Admin";
  if (role === "staff") return "Thủ kho / Backoffice";
  return "Sale";
}

function requestStatusLabel(status: RequestRow["status"]) {
  const map: Record<RequestRow["status"], string> = {
    submitted: "Mới tạo",
    received: "Đã tiếp nhận",
    pending_admin: "Chờ admin duyệt",
    approved: "Đã duyệt",
    rejected: "Đã từ chối",
    completed: "Hoàn tất",
    cancelled: "Đã hủy",
  };
  return map[status];
}

function requestStatusClass(status: RequestRow["status"]) {
  const map: Record<RequestRow["status"], string> = {
    submitted: "bg-sky-100 text-sky-800",
    received: "bg-violet-100 text-violet-800",
    pending_admin: "bg-amber-100 text-amber-800",
    approved: "bg-emerald-100 text-emerald-800",
    rejected: "bg-rose-100 text-rose-800",
    completed: "bg-green-100 text-green-800",
    cancelled: "bg-slate-200 text-slate-700",
  };
  return map[status];
}

function movementLabel(value: string) {
  const map: Record<string, string> = {
    NHAP: "Nhập kho",
    XUAT: "Xuất kho",
    KIEM_KE: "Kiểm kê",
    CHUYEN_KHO: "Chuyển vị trí",
    HANG_LOI: "Hàng lỗi",
  };
  return map[value] || value;
}

export default function Page() {
  const [activeTab, setActiveTab] = useState<TabKey>("dashboard");
  const [loading, setLoading] = useState(true);
  const [loginLoading, setLoginLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [search, setSearch] = useState("");

  const [profile, setProfile] = useState<Profile | null>(null);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [inventoryBalances, setInventoryBalances] = useState<InventoryBalance[]>([]);
  const [stockLocations, setStockLocations] = useState<StockLocation[]>([]);
  const [movements, setMovements] = useState<MovementRow[]>([]);
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [defectItems, setDefectItems] = useState<DefectItem[]>([]);

  const [receiveForm, setReceiveForm] = useState({
    warehouseId: "",
    productId: "",
    quantity: "",
    note: "",
  });

  const [issueForm, setIssueForm] = useState({
    warehouseId: "",
    productId: "",
    quantity: "",
    issueType: "Bán sỉ",
    customerName: "",
    orderCode: "",
    unitSalePrice: "",
    note: "",
  });

  const [countForm, setCountForm] = useState({
    warehouseId: "",
    productId: "",
    actualQuantity: "",
    note: "",
  });

  const [transferForm, setTransferForm] = useState({
    warehouseId: "",
    productId: "",
    newLocation: "",
    note: "",
  });

  const warehouseById = useMemo(
    () => Object.fromEntries(warehouses.map((w) => [w.id, w])),
    [warehouses]
  );

  const productById = useMemo(
    () => Object.fromEntries(products.map((p) => [p.id, p])),
    [products]
  );

  const nvcWarehouse = useMemo(
    () => warehouses.find((w) => w.code === "NVC") || null,
    [warehouses]
  );

  const inventoryView = useMemo(() => {
    return products.map((product) => {
      const totalQuantity = inventoryBalances
        .filter((row) => row.product_id === product.id)
        .reduce((sum, row) => sum + Number(row.quantity || 0), 0);

      const nvcLocation = stockLocations.find(
        (loc) => loc.product_id === product.id && loc.warehouse_id === nvcWarehouse?.id
      );

      return {
        ...product,
        quantity: totalQuantity,
        location_code: nvcLocation?.location_code || "—",
        low_stock: totalQuantity <= (product.min_stock || 0),
      };
    });
  }, [inventoryBalances, nvcWarehouse?.id, products, stockLocations]);

  const filteredInventory = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    if (!keyword) return inventoryView;

    return inventoryView.filter((item) =>
      [
        item.warehouse_code,
        item.name,
        item.category,
        item.product_type,
        item.sku,
        item.location_code,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(keyword))
    );
  }, [inventoryView, search]);

  const stats = useMemo(() => {
    return {
      totalWarehouses: warehouses.length,
      totalProducts: products.length,
      totalQuantity: inventoryView.reduce((sum, item) => sum + item.quantity, 0),
      lowStockCount: inventoryView.filter((item) => item.low_stock).length,
      requestCount: requests.length,
      defectCount: defectItems.length,
    };
  }, [defectItems.length, inventoryView, products.length, requests.length, warehouses.length]);

  const canOperateStock = profile?.role === "admin" || profile?.role === "staff";
  const canSeeBackofficeTabs = profile?.role === "admin" || profile?.role === "staff";

  const loadAppData = async () => {
    setLoading(true);
    setMessage("");

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError) {
      setMessage(`Lỗi user: ${userError.message}`);
      setProfile(null);
      setLoading(false);
      return;
    }

    if (!user) {
      setProfile(null);
      setWarehouses([]);
      setProducts([]);
      setInventoryBalances([]);
      setStockLocations([]);
      setMovements([]);
      setRequests([]);
      setDefectItems([]);
      setLoading(false);
      return;
    }

    const { data: profileData, error: profileError } = await supabase
      .from("profiles")
      .select("id, email, full_name, role")
      .eq("id", user.id)
      .single();

    if (profileError) {
      setMessage(`Lỗi profile: ${profileError.message}`);
      setProfile(null);
      setLoading(false);
      return;
    }

    setProfile(profileData);

    const [warehousesRes, productsRes, inventoryRes, locationsRes, movementsRes, requestsRes, defectsRes] =
      await Promise.all([
        supabase.from("warehouses").select("id, code, name, location_text").order("code"),
        supabase
          .from("products")
          .select("id, sku, warehouse_code, name, product_type, category, image_url, min_stock")
          .order("warehouse_code"),
        supabase.from("inventory_balances").select("id, warehouse_id, product_id, quantity"),
        supabase.from("stock_locations").select("id, warehouse_id, product_id, location_code"),
        supabase
          .from("movements")
          .select(
            "id, movement_type, warehouse_id, product_id, request_id, quantity, issue_type, customer_name, order_code, unit_sale_price, estimated_revenue, note, created_at"
          )
          .order("created_at", { ascending: false }),
        supabase
          .from("requests")
          .select(
            "id, request_code, request_type, status, product_id, warehouse_id, source_warehouse_id, destination_warehouse_id, quantity, issue_type, customer_name, order_code, note, resolution_note, created_by, created_at, updated_at"
          )
          .order("created_at", { ascending: false }),
        supabase
          .from("defect_items")
          .select("id, warehouse_id, product_id, quantity, reason, status, note, created_at")
          .order("created_at", { ascending: false }),
      ]);

    if (warehousesRes.error) {
      setMessage(`Lỗi kho: ${warehousesRes.error.message}`);
      setLoading(false);
      return;
    }

    if (productsRes.error) {
      setMessage(`Lỗi sản phẩm: ${productsRes.error.message}`);
      setLoading(false);
      return;
    }

    if (inventoryRes.error) {
      setMessage(`Lỗi tồn kho: ${inventoryRes.error.message}`);
      setLoading(false);
      return;
    }

    if (locationsRes.error) {
      setMessage(`Lỗi vị trí: ${locationsRes.error.message}`);
      setLoading(false);
      return;
    }

    if (movementsRes.error && (profileData.role === "admin" || profileData.role === "staff")) {
      setMessage(`Lỗi lịch sử giao dịch: ${movementsRes.error.message}`);
      setLoading(false);
      return;
    }

    if (requestsRes.error) {
      setMessage(`Lỗi yêu cầu: ${requestsRes.error.message}`);
      setLoading(false);
      return;
    }

    if (defectsRes.error && (profileData.role === "admin" || profileData.role === "staff")) {
      setMessage(`Lỗi hàng lỗi: ${defectsRes.error.message}`);
      setLoading(false);
      return;
    }

    setWarehouses((warehousesRes.data || []) as Warehouse[]);
    setProducts((productsRes.data || []) as Product[]);
    setInventoryBalances((inventoryRes.data || []) as InventoryBalance[]);
    setStockLocations((locationsRes.data || []) as StockLocation[]);
    setMovements(((movementsRes.data || []) as MovementRow[]) || []);
    setRequests(((requestsRes.data || []) as RequestRow[]) || []);
    setDefectItems(((defectsRes.data || []) as DefectItem[]) || []);

    const defaultWarehouseId = (warehousesRes.data || []).find((w) => w.code === "NVC")?.id || "";

    setReceiveForm((prev) => ({ ...prev, warehouseId: prev.warehouseId || defaultWarehouseId }));
    setIssueForm((prev) => ({ ...prev, warehouseId: prev.warehouseId || defaultWarehouseId }));
    setCountForm((prev) => ({ ...prev, warehouseId: prev.warehouseId || defaultWarehouseId }));
    setTransferForm((prev) => ({ ...prev, warehouseId: prev.warehouseId || defaultWarehouseId }));

    setLoading(false);
  };

  useEffect(() => {
    loadAppData();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      loadAppData();
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleLogin = async () => {
    if (!email || !password) {
      setMessage("Vui lòng nhập email và mật khẩu.");
      return;
    }

    setLoginLoading(true);
    setMessage("");

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setMessage(`Đăng nhập thất bại: ${error.message}`);
    } else {
      setEmail("");
      setPassword("");
    }

    setLoginLoading(false);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  const getInventoryQuantity = (warehouseId: string, productId: string) => {
    return (
      inventoryBalances.find(
        (row) => row.warehouse_id === warehouseId && row.product_id === productId
      )?.quantity || 0
    );
  };

  const upsertInventoryBalance = async (
    warehouseId: string,
    productId: string,
    nextQuantity: number
  ) => {
    const existing = inventoryBalances.find(
      (row) => row.warehouse_id === warehouseId && row.product_id === productId
    );

    if (existing) {
      return supabase
        .from("inventory_balances")
        .update({ quantity: nextQuantity })
        .eq("id", existing.id);
    }

    return supabase.from("inventory_balances").insert({
      warehouse_id: warehouseId,
      product_id: productId,
      quantity: nextQuantity,
    });
  };

  const upsertStockLocation = async (
    warehouseId: string,
    productId: string,
    locationCode: string
  ) => {
    const existing = stockLocations.find(
      (row) => row.warehouse_id === warehouseId && row.product_id === productId
    );

    if (existing) {
      return supabase
        .from("stock_locations")
        .update({ location_code: locationCode })
        .eq("id", existing.id);
    }

    return supabase.from("stock_locations").insert({
      warehouse_id: warehouseId,
      product_id: productId,
      location_code: locationCode,
    });
  };

  const handleReceiveSubmit = async () => {
    if (!profile) return;
    const quantity = Number(receiveForm.quantity || 0);

    if (!receiveForm.warehouseId || !receiveForm.productId || quantity <= 0) {
      setMessage("Vui lòng chọn kho, sản phẩm và nhập số lượng hợp lệ.");
      return;
    }

    setSaving(true);
    setMessage("");

    const current = getInventoryQuantity(receiveForm.warehouseId, receiveForm.productId);
    const balanceRes = await upsertInventoryBalance(
      receiveForm.warehouseId,
      receiveForm.productId,
      current + quantity
    );

    if (balanceRes.error) {
      setMessage(`Lỗi cập nhật tồn kho: ${balanceRes.error.message}`);
      setSaving(false);
      return;
    }

    const movementRes = await supabase.from("movements").insert({
      movement_type: "NHAP",
      warehouse_id: receiveForm.warehouseId,
      product_id: receiveForm.productId,
      quantity,
      note: receiveForm.note || "Nhập kho thủ công",
      created_by: profile.id,
    });

    if (movementRes.error) {
      setMessage(`Lỗi ghi lịch sử nhập kho: ${movementRes.error.message}`);
      setSaving(false);
      return;
    }

    setReceiveForm({
      warehouseId: nvcWarehouse?.id || "",
      productId: "",
      quantity: "",
      note: "",
    });
    await loadAppData();
    setMessage("Đã nhập kho thành công.");
    setSaving(false);
  };

  const handleIssueSubmit = async () => {
    if (!profile) return;
    const quantity = Number(issueForm.quantity || 0);

    if (!issueForm.warehouseId || !issueForm.productId || quantity <= 0) {
      setMessage("Vui lòng chọn kho, sản phẩm và nhập số lượng hợp lệ.");
      return;
    }

    const current = getInventoryQuantity(issueForm.warehouseId, issueForm.productId);
    if (current < quantity) {
      setMessage(`Không đủ tồn kho. Hiện còn ${current}.`);
      return;
    }

    setSaving(true);
    setMessage("");

    const balanceRes = await upsertInventoryBalance(
      issueForm.warehouseId,
      issueForm.productId,
      current - quantity
    );

    if (balanceRes.error) {
      setMessage(`Lỗi cập nhật tồn kho: ${balanceRes.error.message}`);
      setSaving(false);
      return;
    }

    const unitSalePrice = Number(issueForm.unitSalePrice || 0) || null;
    const estimatedRevenue =
      issueForm.issueType === "Bán sỉ" || issueForm.issueType === "Bán lẻ"
        ? Number(issueForm.unitSalePrice || 0) * quantity
        : null;

    const movementRes = await supabase.from("movements").insert({
      movement_type: "XUAT",
      warehouse_id: issueForm.warehouseId,
      product_id: issueForm.productId,
      quantity,
      issue_type: issueForm.issueType,
      customer_name: issueForm.customerName || null,
      order_code: issueForm.orderCode || null,
      unit_sale_price: unitSalePrice,
      estimated_revenue: estimatedRevenue,
      note: issueForm.note || "Xuất kho thủ công",
      created_by: profile.id,
    });

    if (movementRes.error) {
      setMessage(`Lỗi ghi lịch sử xuất kho: ${movementRes.error.message}`);
      setSaving(false);
      return;
    }

    setIssueForm({
      warehouseId: nvcWarehouse?.id || "",
      productId: "",
      quantity: "",
      issueType: "Bán sỉ",
      customerName: "",
      orderCode: "",
      unitSalePrice: "",
      note: "",
    });
    await loadAppData();
    setMessage("Đã xuất kho thành công.");
    setSaving(false);
  };

  const handleCountSubmit = async () => {
    if (!profile) return;
    const actualQuantity = Number(countForm.actualQuantity);

    if (!countForm.warehouseId || !countForm.productId || Number.isNaN(actualQuantity) || actualQuantity < 0) {
      setMessage("Vui lòng nhập kho, sản phẩm và số lượng thực tế hợp lệ.");
      return;
    }

    setSaving(true);
    setMessage("");

    const current = getInventoryQuantity(countForm.warehouseId, countForm.productId);
    const diff = actualQuantity - current;

    const balanceRes = await upsertInventoryBalance(
      countForm.warehouseId,
      countForm.productId,
      actualQuantity
    );

    if (balanceRes.error) {
      setMessage(`Lỗi cập nhật tồn sau kiểm kê: ${balanceRes.error.message}`);
      setSaving(false);
      return;
    }

    const movementRes = await supabase.from("movements").insert({
      movement_type: "KIEM_KE",
      warehouse_id: countForm.warehouseId,
      product_id: countForm.productId,
      quantity: diff,
      note: countForm.note || `Điều chỉnh tồn từ ${current} thành ${actualQuantity}`,
      created_by: profile.id,
    });

    if (movementRes.error) {
      setMessage(`Lỗi ghi lịch sử kiểm kê: ${movementRes.error.message}`);
      setSaving(false);
      return;
    }

    setCountForm({
      warehouseId: nvcWarehouse?.id || "",
      productId: "",
      actualQuantity: "",
      note: "",
    });
    await loadAppData();
    setMessage("Đã cập nhật kiểm kê thành công.");
    setSaving(false);
  };

  const handleTransferSubmit = async () => {
    if (!profile) return;

    if (!transferForm.warehouseId || !transferForm.productId || !transferForm.newLocation.trim()) {
      setMessage("Vui lòng chọn kho, sản phẩm và nhập vị trí mới.");
      return;
    }

    setSaving(true);
    setMessage("");

    const normalizedLocation = transferForm.newLocation.trim().toUpperCase();
    const locationRes = await upsertStockLocation(
      transferForm.warehouseId,
      transferForm.productId,
      normalizedLocation
    );

    if (locationRes.error) {
      setMessage(`Lỗi cập nhật vị trí: ${locationRes.error.message}`);
      setSaving(false);
      return;
    }

    const movementRes = await supabase.from("movements").insert({
      movement_type: "CHUYEN_KHO",
      warehouse_id: transferForm.warehouseId,
      product_id: transferForm.productId,
      quantity: 0,
      note: transferForm.note || `Cập nhật vị trí thành ${normalizedLocation}`,
      created_by: profile.id,
    });

    if (movementRes.error) {
      setMessage(`Lỗi ghi lịch sử chuyển vị trí: ${movementRes.error.message}`);
      setSaving(false);
      return;
    }

    setTransferForm({
      warehouseId: nvcWarehouse?.id || "",
      productId: "",
      newLocation: "",
      note: "",
    });
    await loadAppData();
    setMessage("Đã cập nhật vị trí hàng hóa.");
    setSaving(false);
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-600">
        Đang tải dữ liệu...
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <Card className="w-full max-w-md rounded-3xl">
          <CardHeader>
            <CardTitle>Đăng nhập Libra Pet</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label>Email</Label>
              <Input
                className="mt-2 rounded-2xl"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </div>

            <div>
              <Label>Mật khẩu</Label>
              <Input
                type="password"
                className="mt-2 rounded-2xl"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Nhập mật khẩu"
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleLogin();
                }}
              />
            </div>

            {message ? (
              <div className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-600">
                {message}
              </div>
            ) : null}

            <Button className="w-full rounded-2xl" onClick={handleLogin} disabled={loginLoading}>
              {loginLoading ? "Đang đăng nhập..." : "Đăng nhập"}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="grid min-h-screen grid-cols-1 lg:grid-cols-[260px_1fr]">
        <aside className="border-r border-slate-200 bg-white p-5">
          <div className="flex items-center gap-3">
            <div className="rounded-2xl bg-slate-900 p-3 text-white">
              <Boxes className="h-5 w-5" />
            </div>
            <div>
              <div className="text-lg font-bold">Quản lý Kho Libra Pet</div>
              <div className="text-sm text-slate-500">{roleLabel(profile.role)}</div>
            </div>
          </div>

          <nav className="mt-8 space-y-2">
            {[
              ["dashboard", "Dashboard", BarChart3],
              ["inventory", "Danh mục hàng / Tồn kho", Package],
              ...(canOperateStock
                ? [
                    ["receive", "Nhập kho", ArrowDownToLine],
                    ["issue", "Xuất kho", ArrowUpFromLine],
                    ["count", "Kiểm kê", ClipboardList],
                    ["transfer", "Chuyển vị trí", ArrowRightLeft],
                  ]
                : []),
              ["requests", "Yêu cầu", ClipboardCheck],
              ...(canSeeBackofficeTabs ? [["defects", "Hàng lỗi", TriangleAlert]] : []),
              ...(canSeeBackofficeTabs ? [["history", "Lịch sử giao dịch", History]] : []),
            ].map(([key, label, Icon]) => {
              const LucideIcon = Icon as typeof BarChart3;
              return (
                <button
                  key={String(key)}
                  onClick={() => setActiveTab(key as TabKey)}
                  className={`flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left transition ${
                    activeTab === key
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <LucideIcon className="h-4 w-4" />
                  <span className="text-sm font-medium">{label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        <main className="p-4 lg:p-6">
          <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Quản lý kho Libra Pet</h1>
              <p className="text-sm text-slate-500">
                Xin chào, <span className="font-medium text-slate-700">{profile.full_name}</span>
              </p>
            </div>

            <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
              <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-2 shadow-sm">
                <Search className="h-4 w-4 text-slate-400" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm mã hàng, tên hàng, vị trí..."
                  className="border-0 p-0 shadow-none focus-visible:ring-0"
                />
              </div>
              <Button variant="outline" className="rounded-2xl" onClick={handleLogout}>
                <LogOut className="mr-2 h-4 w-4" />
                Đăng xuất
              </Button>
            </div>
          </div>

          {message ? (
            <div className="mb-4 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-700">
              {message}
            </div>
          ) : null}

          {activeTab === "dashboard" ? (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
                <Card className="rounded-3xl"><CardContent className="p-5"><div className="text-sm text-slate-500">Tổng số kho</div><div className="mt-2 text-3xl font-bold text-slate-900">{stats.totalWarehouses}</div></CardContent></Card>
                <Card className="rounded-3xl"><CardContent className="p-5"><div className="text-sm text-slate-500">Tổng sản phẩm</div><div className="mt-2 text-3xl font-bold text-slate-900">{stats.totalProducts}</div></CardContent></Card>
                <Card className="rounded-3xl"><CardContent className="p-5"><div className="text-sm text-slate-500">Tổng số lượng tồn</div><div className="mt-2 text-3xl font-bold text-slate-900">{stats.totalQuantity}</div></CardContent></Card>
                <Card className="rounded-3xl"><CardContent className="p-5"><div className="text-sm text-slate-500">Mặt hàng sắp hết</div><div className="mt-2 text-3xl font-bold text-slate-900">{stats.lowStockCount}</div></CardContent></Card>
              </div>
            </div>
          ) : null}

          {activeTab === "inventory" ? (
            <Card className="rounded-3xl">
              <CardHeader><CardTitle>Danh mục hàng / Tồn kho</CardTitle></CardHeader>
              <CardContent>
                <div className="overflow-x-auto rounded-2xl border border-slate-200">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Mã hàng</TableHead>
                        <TableHead>Tên hàng</TableHead>
                        <TableHead>Danh mục</TableHead>
                        <TableHead>Loại hàng</TableHead>
                        <TableHead>SKU</TableHead>
                        <TableHead>Vị trí</TableHead>
                        <TableHead className="text-right">Tồn hiện tại</TableHead>
                        <TableHead className="text-right">Tồn tối thiểu</TableHead>
                        <TableHead>Trạng thái</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredInventory.map((row) => (
                        <TableRow key={row.id}>
                          <TableCell className="font-medium">{row.warehouse_code}</TableCell>
                          <TableCell>{row.name}</TableCell>
                          <TableCell>{row.category}</TableCell>
                          <TableCell>{row.product_type}</TableCell>
                          <TableCell>{row.sku || "—"}</TableCell>
                          <TableCell>{row.location_code}</TableCell>
                          <TableCell className="text-right font-semibold">{row.quantity}</TableCell>
                          <TableCell className="text-right">{row.min_stock}</TableCell>
                          <TableCell>
                            {row.low_stock ? (
                              <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100">Sắp hết hàng</Badge>
                            ) : (
                              <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100">Ổn định</Badge>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          ) : null}

          {activeTab === "receive" && canOperateStock ? (
            <Card className="rounded-3xl">
              <CardHeader><CardTitle>Nhập kho</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
                  <div>
                    <Label>Kho nhập</Label>
                    <Select value={receiveForm.warehouseId} onValueChange={(value) => setReceiveForm((prev) => ({ ...prev, warehouseId: value }))}>
                      <SelectTrigger className="mt-2 rounded-2xl"><SelectValue placeholder="Chọn kho" /></SelectTrigger>
                      <SelectContent>{warehouses.map((warehouse) => <SelectItem key={warehouse.id} value={warehouse.id}>{warehouse.code} - {warehouse.name}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Sản phẩm</Label>
                    <Select value={receiveForm.productId} onValueChange={(value) => setReceiveForm((prev) => ({ ...prev, productId: value }))}>
                      <SelectTrigger className="mt-2 rounded-2xl"><SelectValue placeholder="Chọn sản phẩm" /></SelectTrigger>
                      <SelectContent>{products.map((product) => <SelectItem key={product.id} value={product.id}>{product.warehouse_code} - {product.name}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Số lượng nhập</Label>
                    <Input type="number" min="1" className="mt-2 rounded-2xl" value={receiveForm.quantity} onChange={(e) => setReceiveForm((prev) => ({ ...prev, quantity: e.target.value }))} />
                  </div>
                  <div>
                    <Label>Ghi chú</Label>
                    <Input className="mt-2 rounded-2xl" value={receiveForm.note} onChange={(e) => setReceiveForm((prev) => ({ ...prev, note: e.target.value }))} placeholder="Ví dụ: nhập từ nhà cung cấp" />
                  </div>
                </div>
                <div className="flex justify-end"><Button className="rounded-2xl" onClick={handleReceiveSubmit} disabled={saving}>{saving ? "Đang lưu..." : "Xác nhận nhập kho"}</Button></div>
              </CardContent>
            </Card>
          ) : null}

          {activeTab === "issue" && canOperateStock ? (
            <Card className="rounded-3xl">
              <CardHeader><CardTitle>Xuất kho</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
                  <div>
                    <Label>Kho xuất</Label>
                    <Select value={issueForm.warehouseId} onValueChange={(value) => setIssueForm((prev) => ({ ...prev, warehouseId: value }))}>
                      <SelectTrigger className="mt-2 rounded-2xl"><SelectValue placeholder="Chọn kho" /></SelectTrigger>
                      <SelectContent>{warehouses.map((warehouse) => <SelectItem key={warehouse.id} value={warehouse.id}>{warehouse.code} - {warehouse.name}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Sản phẩm</Label>
                    <Select value={issueForm.productId} onValueChange={(value) => setIssueForm((prev) => ({ ...prev, productId: value }))}>
                      <SelectTrigger className="mt-2 rounded-2xl"><SelectValue placeholder="Chọn sản phẩm" /></SelectTrigger>
                      <SelectContent>{products.map((product) => <SelectItem key={product.id} value={product.id}>{product.warehouse_code} - {product.name}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Số lượng xuất</Label>
                    <Input type="number" min="1" className="mt-2 rounded-2xl" value={issueForm.quantity} onChange={(e) => setIssueForm((prev) => ({ ...prev, quantity: e.target.value }))} />
                  </div>
                  <div>
                    <Label>Loại xuất</Label>
                    <Select value={issueForm.issueType} onValueChange={(value) => setIssueForm((prev) => ({ ...prev, issueType: value }))}>
                      <SelectTrigger className="mt-2 rounded-2xl"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Bán sỉ">Bán sỉ</SelectItem>
                        <SelectItem value="Bán lẻ">Bán lẻ</SelectItem>
                        <SelectItem value="Nội bộ">Nội bộ</SelectItem>
                        <SelectItem value="Khác">Khác</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Khách / đại lý</Label>
                    <Input className="mt-2 rounded-2xl" value={issueForm.customerName} onChange={(e) => setIssueForm((prev) => ({ ...prev, customerName: e.target.value }))} />
                  </div>
                  <div>
                    <Label>Mã đơn</Label>
                    <Input className="mt-2 rounded-2xl" value={issueForm.orderCode} onChange={(e) => setIssueForm((prev) => ({ ...prev, orderCode: e.target.value.toUpperCase() }))} />
                  </div>
                  <div>
                    <Label>Đơn giá</Label>
                    <Input type="number" min="0" className="mt-2 rounded-2xl" value={issueForm.unitSalePrice} onChange={(e) => setIssueForm((prev) => ({ ...prev, unitSalePrice: e.target.value }))} />
                  </div>
                </div>
                <div>
                  <Label>Ghi chú</Label>
                  <Textarea className="mt-2 rounded-2xl" value={issueForm.note} onChange={(e) => setIssueForm((prev) => ({ ...prev, note: e.target.value }))} />
                </div>
                <div className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">Doanh thu tạm tính: <span className="font-semibold text-slate-900">{currency((Number(issueForm.unitSalePrice || 0) || 0) * (Number(issueForm.quantity || 0) || 0))}</span></div>
                <div className="flex justify-end"><Button className="rounded-2xl" onClick={handleIssueSubmit} disabled={saving}>{saving ? "Đang lưu..." : "Xác nhận xuất kho"}</Button></div>
              </CardContent>
            </Card>
          ) : null}

          {activeTab === "count" && canOperateStock ? (
            <Card className="rounded-3xl">
              <CardHeader><CardTitle>Kiểm kê</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
                  <div>
                    <Label>Kho</Label>
                    <Select value={countForm.warehouseId} onValueChange={(value) => setCountForm((prev) => ({ ...prev, warehouseId: value }))}>
                      <SelectTrigger className="mt-2 rounded-2xl"><SelectValue placeholder="Chọn kho" /></SelectTrigger>
                      <SelectContent>{warehouses.map((warehouse) => <SelectItem key={warehouse.id} value={warehouse.id}>{warehouse.code} - {warehouse.name}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Sản phẩm</Label>
                    <Select value={countForm.productId} onValueChange={(value) => setCountForm((prev) => ({ ...prev, productId: value }))}>
                      <SelectTrigger className="mt-2 rounded-2xl"><SelectValue placeholder="Chọn sản phẩm" /></SelectTrigger>
                      <SelectContent>{products.map((product) => <SelectItem key={product.id} value={product.id}>{product.warehouse_code} - {product.name}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Số lượng thực tế</Label>
                    <Input type="number" min="0" className="mt-2 rounded-2xl" value={countForm.actualQuantity} onChange={(e) => setCountForm((prev) => ({ ...prev, actualQuantity: e.target.value }))} />
                  </div>
                  <div>
                    <Label>Ghi chú</Label>
                    <Input className="mt-2 rounded-2xl" value={countForm.note} onChange={(e) => setCountForm((prev) => ({ ...prev, note: e.target.value }))} />
                  </div>
                </div>
                <div className="flex justify-end"><Button className="rounded-2xl" onClick={handleCountSubmit} disabled={saving}>{saving ? "Đang lưu..." : "Cập nhật kiểm kê"}</Button></div>
              </CardContent>
            </Card>
          ) : null}

          {activeTab === "transfer" && canOperateStock ? (
            <Card className="rounded-3xl">
              <CardHeader><CardTitle>Chuyển vị trí</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
                  <div>
                    <Label>Kho</Label>
                    <Select value={transferForm.warehouseId} onValueChange={(value) => setTransferForm((prev) => ({ ...prev, warehouseId: value }))}>
                      <SelectTrigger className="mt-2 rounded-2xl"><SelectValue placeholder="Chọn kho" /></SelectTrigger>
                      <SelectContent>{warehouses.map((warehouse) => <SelectItem key={warehouse.id} value={warehouse.id}>{warehouse.code} - {warehouse.name}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Sản phẩm</Label>
                    <Select value={transferForm.productId} onValueChange={(value) => setTransferForm((prev) => ({ ...prev, productId: value }))}>
                      <SelectTrigger className="mt-2 rounded-2xl"><SelectValue placeholder="Chọn sản phẩm" /></SelectTrigger>
                      <SelectContent>{products.map((product) => <SelectItem key={product.id} value={product.id}>{product.warehouse_code} - {product.name}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Vị trí mới</Label>
                    <Input className="mt-2 rounded-2xl" value={transferForm.newLocation} onChange={(e) => setTransferForm((prev) => ({ ...prev, newLocation: e.target.value.toUpperCase() }))} placeholder="A1 / B2 / K3" />
                  </div>
                  <div>
                    <Label>Ghi chú</Label>
                    <Input className="mt-2 rounded-2xl" value={transferForm.note} onChange={(e) => setTransferForm((prev) => ({ ...prev, note: e.target.value }))} />
                  </div>
                </div>
                <div className="flex justify-end"><Button className="rounded-2xl" onClick={handleTransferSubmit} disabled={saving}>{saving ? "Đang lưu..." : "Xác nhận chuyển vị trí"}</Button></div>
              </CardContent>
            </Card>
          ) : null}

          {activeTab === "requests" ? (
            <Card className="rounded-3xl">
              <CardHeader><CardTitle>Yêu cầu</CardTitle></CardHeader>
              <CardContent>
                <div className="overflow-x-auto rounded-2xl border border-slate-200">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Mã yêu cầu</TableHead>
                        <TableHead>Loại</TableHead>
                        <TableHead>Hàng hóa</TableHead>
                        <TableHead className="text-right">Số lượng</TableHead>
                        <TableHead>Trạng thái</TableHead>
                        <TableHead>Thời gian</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {requests.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={6} className="py-8 text-center text-slate-500">Chưa có yêu cầu nào.</TableCell>
                        </TableRow>
                      ) : (
                        requests.map((request) => (
                          <TableRow key={request.id}>
                            <TableCell className="font-medium">{request.request_code}</TableCell>
                            <TableCell>{request.request_type === "restock_request" ? "Nhập thêm ST → NVC" : "Xuất hàng"}</TableCell>
                            <TableCell>{productById[request.product_id]?.warehouse_code} - {productById[request.product_id]?.name}</TableCell>
                            <TableCell className="text-right font-semibold">{request.quantity}</TableCell>
                            <TableCell><Badge className={requestStatusClass(request.status)}>{requestStatusLabel(request.status)}</Badge></TableCell>
                            <TableCell>{formatDateTime(request.created_at)}</TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          ) : null}

          {activeTab === "defects" && canSeeBackofficeTabs ? (
            <Card className="rounded-3xl">
              <CardHeader><CardTitle>Hàng lỗi</CardTitle></CardHeader>
              <CardContent>
                <div className="overflow-x-auto rounded-2xl border border-slate-200">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Sản phẩm</TableHead>
                        <TableHead>Kho</TableHead>
                        <TableHead className="text-right">Số lượng lỗi</TableHead>
                        <TableHead>Lý do</TableHead>
                        <TableHead>Trạng thái</TableHead>
                        <TableHead>Thời gian</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {defectItems.length === 0 ? (
                        <TableRow><TableCell colSpan={6} className="py-8 text-center text-slate-500">Chưa có dữ liệu hàng lỗi.</TableCell></TableRow>
                      ) : (
                        defectItems.map((item) => (
                          <TableRow key={item.id}>
                            <TableCell>{productById[item.product_id]?.warehouse_code} - {productById[item.product_id]?.name}</TableCell>
                            <TableCell>{warehouseById[item.warehouse_id]?.code} - {warehouseById[item.warehouse_id]?.name}</TableCell>
                            <TableCell className="text-right font-semibold">{item.quantity}</TableCell>
                            <TableCell>{item.reason || "—"}</TableCell>
                            <TableCell>{item.status}</TableCell>
                            <TableCell>{formatDateTime(item.created_at)}</TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          ) : null}

          {activeTab === "history" && canSeeBackofficeTabs ? (
            <Card className="rounded-3xl">
              <CardHeader><CardTitle>Lịch sử giao dịch</CardTitle></CardHeader>
              <CardContent>
                <div className="overflow-x-auto rounded-2xl border border-slate-200">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Thời gian</TableHead>
                        <TableHead>Loại</TableHead>
                        <TableHead>Hàng hóa</TableHead>
                        <TableHead>Kho</TableHead>
                        <TableHead className="text-right">Số lượng</TableHead>
                        <TableHead>Ghi chú</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {movements.length === 0 ? (
                        <TableRow><TableCell colSpan={6} className="py-8 text-center text-slate-500">Chưa có lịch sử giao dịch.</TableCell></TableRow>
                      ) : (
                        movements.map((movement) => (
                          <TableRow key={movement.id}>
                            <TableCell>{formatDateTime(movement.created_at)}</TableCell>
                            <TableCell>{movementLabel(movement.movement_type)}</TableCell>
                            <TableCell>{productById[movement.product_id]?.warehouse_code} - {productById[movement.product_id]?.name}</TableCell>
                            <TableCell>{warehouseById[movement.warehouse_id]?.code} - {warehouseById[movement.warehouse_id]?.name}</TableCell>
                            <TableCell className="text-right font-semibold">{movement.quantity}</TableCell>
                            <TableCell>{movement.note || "—"}</TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          ) : null}
        </main>
      </div>
    </div>
  );
}
