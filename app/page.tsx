"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";

type AppRole = "admin" | "staff" | "sale";
type MenuKey =
  | "dashboard"
  | "kho"
  | "san_pham"
  | "nhap_kho"
  | "xuat_kho"
  | "kiem_ke"
  | "chuyen_vi_tri"
  | "yeu_cau"
  | "hang_loi"
  | "lich_su";
type RequestType = "issue_request" | "restock_request";
type RequestStatus =
  | "submitted"
  | "received"
  | "pending_admin"
  | "approved"
  | "rejected"
  | "completed"
  | "cancelled";
type DefectStatus = "waiting_return" | "liquidation" | "disposal";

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

type Profile = {
  id: string;
  email: string | null;
  full_name: string;
  role: AppRole;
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

type RequestRow = {
  id: string;
  request_code: string;
  request_type: RequestType;
  status: RequestStatus;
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
  defect_quantity: number;
  defect_reason: string | null;
  created_by: string;
  staff_action_by: string | null;
  admin_action_by: string | null;
  completed_by: string | null;
  created_at: string;
  staff_action_at: string | null;
  admin_action_at: string | null;
  completed_at: string | null;
  updated_at: string;
};

type RequestHistoryRow = {
  id: string;
  request_id: string;
  action_label: string;
  actor_id: string | null;
  actor_name_snapshot: string;
  note: string | null;
  created_at: string;
};

type MovementRow = {
  id: string;
  movement_type: "NHAP" | "XUAT" | "KIEM_KE" | "CHUYEN_KHO" | "HANG_LOI";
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
  created_by: string | null;
  created_at: string;
};

type DefectItemRow = {
  id: string;
  warehouse_id: string;
  product_id: string;
  request_id: string | null;
  quantity: number;
  reason: string | null;
  status: DefectStatus;
  note: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

type RequestFormState = {
  request_type: RequestType;
  product_id: string;
  warehouse_id: string;
  quantity: string;
  issue_type: string;
  customer_name: string;
  order_code: string;
  note: string;
  source_warehouse_id: string;
  destination_warehouse_id: string;
};

type ProductFormState = {
  sku: string;
  warehouse_code: string;
  name: string;
  product_type: string;
  category: string;
  image_url: string;
  min_stock: string;
};

type StockMovementForm = {
  warehouse_id: string;
  product_id: string;
  quantity: string;
  note: string;
};

type IssueStockForm = {
  warehouse_id: string;
  product_id: string;
  quantity: string;
  issue_type: string;
  customer_name: string;
  order_code: string;
  unit_sale_price: string;
  note: string;
};

type CountForm = {
  warehouse_id: string;
  product_id: string;
  actual_quantity: string;
  note: string;
};

type TransferLocationForm = {
  warehouse_id: string;
  product_id: string;
  new_location: string;
  note: string;
};

const emptyRequestForm: RequestFormState = {
  request_type: "issue_request",
  product_id: "",
  warehouse_id: "",
  quantity: "",
  issue_type: "Bán sỉ",
  customer_name: "",
  order_code: "",
  note: "",
  source_warehouse_id: "",
  destination_warehouse_id: "",
};

const emptyProductForm: ProductFormState = {
  sku: "",
  warehouse_code: "",
  name: "",
  product_type: "CÁT ĐẬU NÀNH",
  category: "",
  image_url: "",
  min_stock: "0",
};

const emptyStockMovementForm: StockMovementForm = {
  warehouse_id: "",
  product_id: "",
  quantity: "",
  note: "",
};

const emptyIssueStockForm: IssueStockForm = {
  warehouse_id: "",
  product_id: "",
  quantity: "",
  issue_type: "Bán sỉ",
  customer_name: "",
  order_code: "",
  unit_sale_price: "",
  note: "",
};

const emptyCountForm: CountForm = {
  warehouse_id: "",
  product_id: "",
  actual_quantity: "",
  note: "",
};

const emptyTransferLocationForm: TransferLocationForm = {
  warehouse_id: "",
  product_id: "",
  new_location: "",
  note: "",
};

function cls(...arr: Array<string | false | null | undefined>) {
  return arr.filter(Boolean).join(" ");
}

function formatDateTime(value: string | null | undefined) {
  if (!value) return "—";
  try {
    return new Intl.DateTimeFormat("vi-VN", {
      dateStyle: "short",
      timeStyle: "short",
    }).format(new Date(value));
  } catch {
    return value;
  }
}

function requestStatusLabel(status: RequestStatus) {
  const map: Record<RequestStatus, string> = {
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

function requestStatusClass(status: RequestStatus) {
  const map: Record<RequestStatus, string> = {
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

function movementTypeLabel(value: MovementRow["movement_type"]) {
  const map: Record<MovementRow["movement_type"], string> = {
    NHAP: "Nhập kho",
    XUAT: "Xuất kho",
    KIEM_KE: "Kiểm kê",
    CHUYEN_KHO: "Chuyển vị trí",
    HANG_LOI: "Hàng lỗi",
  };
  return map[value];
}

function defectStatusLabel(status: DefectStatus) {
  const map: Record<DefectStatus, string> = {
    waiting_return: "Chờ trả hàng",
    liquidation: "Thanh lý",
    disposal: "Tiêu hủy",
  };
  return map[status];
}

function roleLabel(role: AppRole) {
  const map: Record<AppRole, string> = {
    admin: "Admin",
    staff: "Thủ kho / Backoffice",
    sale: "Sale",
  };
  return map[role];
}

function currency(value: number) {
  return new Intl.NumberFormat("vi-VN").format(value || 0);
}

export default function HomePage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const [userEmail, setUserEmail] = useState("");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [activeMenu, setActiveMenu] = useState<MenuKey>("dashboard");

  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [inventoryBalances, setInventoryBalances] = useState<InventoryBalance[]>([]);
  const [stockLocations, setStockLocations] = useState<StockLocation[]>([]);
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [requestHistory, setRequestHistory] = useState<RequestHistoryRow[]>([]);
  const [movements, setMovements] = useState<MovementRow[]>([]);
  const [defectItems, setDefectItems] = useState<DefectItemRow[]>([]);

  const [requestStatusFilter, setRequestStatusFilter] = useState<"ALL" | RequestStatus>("ALL");
  const [requestKeyword, setRequestKeyword] = useState("");
  const [inventoryKeyword, setInventoryKeyword] = useState("");
  const [inventoryWarehouseFilter, setInventoryWarehouseFilter] = useState("ALL");
  const [historyKeyword, setHistoryKeyword] = useState("");

  const [editingRequestId, setEditingRequestId] = useState<string | null>(null);
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);

  const [requestForm, setRequestForm] = useState<RequestFormState>(emptyRequestForm);
  const [productForm, setProductForm] = useState<ProductFormState>(emptyProductForm);
  const [receiveForm, setReceiveForm] = useState<StockMovementForm>(emptyStockMovementForm);
  const [issueForm, setIssueForm] = useState<IssueStockForm>(emptyIssueStockForm);
  const [countForm, setCountForm] = useState<CountForm>(emptyCountForm);
  const [transferForm, setTransferForm] = useState<TransferLocationForm>(emptyTransferLocationForm);

  const [actionNote, setActionNote] = useState("");
  const [defectQtyInput, setDefectQtyInput] = useState("0");
  const [defectReasonInput, setDefectReasonInput] = useState("");
  const [defectStatusDrafts, setDefectStatusDrafts] = useState<Record<string, DefectStatus>>({});
  const [defectNoteDrafts, setDefectNoteDrafts] = useState<Record<string, string>>({});
  const [locationDrafts, setLocationDrafts] = useState<Record<string, string>>({});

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

  const stWarehouse = useMemo(
    () => warehouses.find((w) => w.code === "ST") || null,
    [warehouses]
  );

  const inventoryRows = useMemo(() => {
    return products.map((product) => {
      const quantity = inventoryBalances
        .filter((b) => b.product_id === product.id)
        .reduce((sum, item) => sum + Number(item.quantity || 0), 0);

      const location = stockLocations.find(
        (loc) => loc.product_id === product.id && loc.warehouse_id === (nvcWarehouse?.id || loc.warehouse_id)
      );

      return {
        ...product,
        quantity,
        location_code: location?.location_code || "—",
      };
    });
  }, [inventoryBalances, nvcWarehouse?.id, products, stockLocations]);

  const selectedRequest = useMemo(
    () => requests.find((r) => r.id === selectedRequestId) || null,
    [requests, selectedRequestId]
  );

  const selectedProduct = useMemo(
    () => inventoryRows.find((item) => item.id === selectedProductId) || null,
    [inventoryRows, selectedProductId]
  );

  const selectedRequestHistory = useMemo(() => {
    if (!selectedRequestId) return [];
    return requestHistory
      .filter((h) => h.request_id === selectedRequestId)
      .sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at));
  }, [requestHistory, selectedRequestId]);

  const visibleRequests = useMemo(() => {
    const keyword = requestKeyword.trim().toLowerCase();
    return requests
      .filter((r) => {
        if (!profile) return false;
        if (profile.role === "sale" && r.created_by !== profile.id) return false;
        if (requestStatusFilter !== "ALL" && r.status !== requestStatusFilter) return false;
        if (!keyword) return true;

        const product = productById[r.product_id];
        return [
          r.request_code,
          product?.warehouse_code,
          product?.name,
          r.customer_name,
          r.order_code,
        ]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(keyword));
      })
      .sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at));
  }, [productById, profile, requestKeyword, requestStatusFilter, requests]);

  const visibleInventory = useMemo(() => {
    const keyword = inventoryKeyword.trim().toLowerCase();
    return inventoryRows.filter((row) => {
      const warehouseMatch =
        inventoryWarehouseFilter === "ALL" ||
        inventoryBalances.some(
          (b) =>
            b.product_id === row.id &&
            b.warehouse_id === inventoryWarehouseFilter
        );

      const keywordMatch =
        !keyword ||
        [
          row.warehouse_code,
          row.name,
          row.category,
          row.product_type,
          row.sku,
          row.location_code,
        ]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(keyword));

      return warehouseMatch && keywordMatch;
    });
  }, [inventoryBalances, inventoryKeyword, inventoryRows, inventoryWarehouseFilter]);

  const visibleMovements = useMemo(() => {
    const keyword = historyKeyword.trim().toLowerCase();
    return movements
      .filter((m) => {
        if (!keyword) return true;
        const product = productById[m.product_id];
        const warehouse = warehouseById[m.warehouse_id];
        return [
          product?.warehouse_code,
          product?.name,
          warehouse?.code,
          warehouse?.name,
          m.note,
          m.customer_name,
          m.order_code,
        ]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(keyword));
      })
      .sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at));
  }, [historyKeyword, movements, productById, warehouseById]);

  const dashboardStats = useMemo(() => {
    const lowStockCount = inventoryRows.filter((p) => p.quantity <= p.min_stock).length;
    const pendingRequests = requests.filter((r) =>
      ["submitted", "received", "pending_admin", "approved"].includes(r.status)
    ).length;

    return {
      warehouses: warehouses.length,
      products: products.length,
      totalUnits: inventoryRows.reduce((sum, p) => sum + p.quantity, 0),
      lowStockCount,
      requests: requests.length,
      pendingRequests,
      defects: defectItems.length,
    };
  }, [defectItems.length, inventoryRows, products.length, requests, warehouses.length]);

  const canManageCatalog = profile?.role === "admin";
  const canOperateStock = profile?.role === "admin" || profile?.role === "staff";
  const canSeeAllRequests = profile?.role === "admin" || profile?.role === "staff";
  const canSeeDefects = profile?.role === "admin" || profile?.role === "staff";
  const canSeeHistory = profile?.role === "admin" || profile?.role === "staff";

  const setDefaultForms = () => {
    setRequestForm({
      ...emptyRequestForm,
      warehouse_id: nvcWarehouse?.id || "",
      source_warehouse_id: stWarehouse?.id || "",
      destination_warehouse_id: nvcWarehouse?.id || "",
    });
    setReceiveForm({ ...emptyStockMovementForm, warehouse_id: nvcWarehouse?.id || "" });
    setIssueForm({ ...emptyIssueStockForm, warehouse_id: nvcWarehouse?.id || "" });
    setCountForm({ ...emptyCountForm, warehouse_id: nvcWarehouse?.id || "" });
    setTransferForm({ ...emptyTransferLocationForm, warehouse_id: nvcWarehouse?.id || "" });
  };

  const loadCurrentUserData = async () => {
    setCheckingSession(true);
    setMessage("");

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      setProfile(null);
      setUserEmail("");
      setWarehouses([]);
      setProducts([]);
      setInventoryBalances([]);
      setStockLocations([]);
      setRequests([]);
      setRequestHistory([]);
      setMovements([]);
      setDefectItems([]);
      setCheckingSession(false);
      return;
    }

    setUserEmail(user.email || "");

    const { data: profileData, error: profileError } = await supabase
      .from("profiles")
      .select("id, email, full_name, role")
      .eq("id", user.id)
      .single();

    if (profileError) {
      setMessage(`Lỗi lấy profile: ${profileError.message}`);
      setCheckingSession(false);
      return;
    }

    setProfile(profileData);

    const [
      warehousesRes,
      productsRes,
      balancesRes,
      locationsRes,
      requestsRes,
      historyRes,
      movementsRes,
      defectsRes,
    ] = await Promise.all([
      supabase.from("warehouses").select("id, code, name, location_text").order("code"),
      supabase
        .from("products")
        .select("id, sku, warehouse_code, name, product_type, category, image_url, min_stock")
        .order("warehouse_code"),
      supabase
        .from("inventory_balances")
        .select("id, warehouse_id, product_id, quantity"),
      supabase
        .from("stock_locations")
        .select("id, warehouse_id, product_id, location_code"),
      supabase
        .from("requests")
        .select(
          "id, request_code, request_type, status, product_id, warehouse_id, source_warehouse_id, destination_warehouse_id, quantity, issue_type, customer_name, order_code, note, resolution_note, defect_quantity, defect_reason, created_by, staff_action_by, admin_action_by, completed_by, created_at, staff_action_at, admin_action_at, completed_at, updated_at"
        )
        .order("created_at", { ascending: false }),
      supabase
        .from("request_history")
        .select("id, request_id, action_label, actor_id, actor_name_snapshot, note, created_at")
        .order("created_at", { ascending: false }),
      supabase
        .from("movements")
        .select(
          "id, movement_type, warehouse_id, product_id, request_id, quantity, issue_type, customer_name, order_code, unit_sale_price, estimated_revenue, note, created_by, created_at"
        )
        .order("created_at", { ascending: false }),
      supabase
        .from("defect_items")
        .select(
          "id, warehouse_id, product_id, request_id, quantity, reason, status, note, created_by, created_at, updated_at"
        )
        .order("created_at", { ascending: false }),
    ]);

    if (warehousesRes.error) {
      setMessage(`Lỗi lấy kho: ${warehousesRes.error.message}`);
      setCheckingSession(false);
      return;
    }
    if (productsRes.error) {
      setMessage(`Lỗi lấy sản phẩm: ${productsRes.error.message}`);
      setCheckingSession(false);
      return;
    }
    if (balancesRes.error) {
      setMessage(`Lỗi lấy tồn kho: ${balancesRes.error.message}`);
      setCheckingSession(false);
      return;
    }
    if (locationsRes.error) {
      setMessage(`Lỗi lấy vị trí: ${locationsRes.error.message}`);
      setCheckingSession(false);
      return;
    }
    if (requestsRes.error) {
      setMessage(`Lỗi lấy yêu cầu: ${requestsRes.error.message}`);
      setCheckingSession(false);
      return;
    }
    if (historyRes.error) {
      setMessage(`Lỗi lấy lịch sử yêu cầu: ${historyRes.error.message}`);
      setCheckingSession(false);
      return;
    }
    if (movementsRes.error && canSeeHistory) {
      setMessage(`Lỗi lấy lịch sử giao dịch: ${movementsRes.error.message}`);
      setCheckingSession(false);
      return;
    }
    if (defectsRes.error && canSeeDefects) {
      setMessage(`Lỗi lấy hàng lỗi: ${defectsRes.error.message}`);
      setCheckingSession(false);
      return;
    }

    setWarehouses((warehousesRes.data || []) as Warehouse[]);
    setProducts((productsRes.data || []) as Product[]);
    setInventoryBalances((balancesRes.data || []) as InventoryBalance[]);
    setStockLocations((locationsRes.data || []) as StockLocation[]);
    setRequests((requestsRes.data || []) as RequestRow[]);
    setRequestHistory((historyRes.data || []) as RequestHistoryRow[]);
    setMovements(((movementsRes.data || []) as MovementRow[]) || []);
    setDefectItems(((defectsRes.data || []) as DefectItemRow[]) || []);
    setCheckingSession(false);
  };

  useEffect(() => {
    loadCurrentUserData();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      loadCurrentUserData();
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (warehouses.length > 0) {
      setDefaultForms();
    }
  }, [warehouses.length]);

  const insertHistory = async (requestId: string, actionLabel: string, note?: string) => {
    if (!profile) return;

    await supabase.from("request_history").insert({
      request_id: requestId,
      action_label: actionLabel,
      actor_id: profile.id,
      actor_name_snapshot: profile.full_name,
      note: note || null,
    });
  };

  const upsertInventoryBalance = async (
    warehouseId: string,
    productId: string,
    nextQuantity: number
  ) => {
    const existing = inventoryBalances.find(
      (item) => item.warehouse_id === warehouseId && item.product_id === productId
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
      (item) => item.warehouse_id === warehouseId && item.product_id === productId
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

  const getBalanceFor = (warehouseId: string, productId: string) => {
    return (
      inventoryBalances.find(
        (item) => item.warehouse_id === warehouseId && item.product_id === productId
      )?.quantity || 0
    );
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    const { error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      setMessage(`Đăng nhập lỗi: ${error.message}`);
    } else {
      setMessage("Đăng nhập thành công.");
      setPassword("");
    }

    setLoading(false);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setMessage("Đã đăng xuất.");
  };

  const handleCreateOrUpdateRequest = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    if (!requestForm.product_id || !requestForm.quantity) {
      setMessage("Vui lòng chọn sản phẩm và nhập số lượng.");
      return;
    }

    const quantity = Number(requestForm.quantity);
    if (!quantity || quantity <= 0) {
      setMessage("Số lượng phải lớn hơn 0.");
      return;
    }

    const requestType = profile.role === "sale" ? "issue_request" : requestForm.request_type;
    const status =
      requestType === "restock_request" ? "pending_admin" : "submitted";

    const payload = {
      request_type: requestType,
      status,
      product_id: requestForm.product_id,
      warehouse_id:
        requestType === "restock_request"
          ? requestForm.destination_warehouse_id
          : requestForm.warehouse_id,
      source_warehouse_id:
        requestType === "restock_request" ? requestForm.source_warehouse_id : null,
      destination_warehouse_id:
        requestType === "restock_request"
          ? requestForm.destination_warehouse_id
          : null,
      quantity,
      issue_type: requestType === "issue_request" ? requestForm.issue_type : null,
      customer_name:
        requestType === "issue_request" ? requestForm.customer_name || null : null,
      order_code: requestType === "issue_request" ? requestForm.order_code || null : null,
      note: requestForm.note || null,
      created_by: profile.id,
    };

    if (editingRequestId) {
      const { error } = await supabase
        .from("requests")
        .update(payload)
        .eq("id", editingRequestId);

      if (error) {
        setMessage(`Lỗi cập nhật yêu cầu: ${error.message}`);
        return;
      }

      await insertHistory(editingRequestId, "Chỉnh sửa yêu cầu", requestForm.note || "");
      setMessage("Đã cập nhật yêu cầu.");
    } else {
      const requestCode = `REQ-${Date.now().toString().slice(-6)}`;
      const { data, error } = await supabase
        .from("requests")
        .insert({ ...payload, request_code: requestCode })
        .select("id")
        .single();

      if (error) {
        setMessage(`Lỗi tạo yêu cầu: ${error.message}`);
        return;
      }

      await insertHistory(
        data.id,
        requestType === "restock_request" ? "Tạo đề xuất nhập thêm" : "Tạo yêu cầu xuất hàng",
        requestForm.note || ""
      );
      setMessage("Đã tạo yêu cầu.");
    }

    setEditingRequestId(null);
    setRequestForm({
      ...emptyRequestForm,
      warehouse_id: nvcWarehouse?.id || "",
      source_warehouse_id: stWarehouse?.id || "",
      destination_warehouse_id: nvcWarehouse?.id || "",
    });
    await loadCurrentUserData();
    setActiveMenu("yeu_cau");
  };

  const handleEditRequest = (req: RequestRow) => {
    setEditingRequestId(req.id);
    setRequestForm({
      request_type: req.request_type,
      product_id: req.product_id,
      warehouse_id: req.warehouse_id,
      quantity: String(req.quantity),
      issue_type: req.issue_type || "Bán sỉ",
      customer_name: req.customer_name || "",
      order_code: req.order_code || "",
      note: req.note || "",
      source_warehouse_id: req.source_warehouse_id || stWarehouse?.id || "",
      destination_warehouse_id: req.destination_warehouse_id || nvcWarehouse?.id || "",
    });
    setActiveMenu("yeu_cau");
  };

  const handleCancelRequest = async (req: RequestRow) => {
    const { error } = await supabase
      .from("requests")
      .update({ status: "cancelled" })
      .eq("id", req.id);

    if (error) {
      setMessage(`Lỗi hủy yêu cầu: ${error.message}`);
      return;
    }

    await insertHistory(req.id, "Hủy yêu cầu", "Sale hủy yêu cầu khi còn mới tạo");
    await loadCurrentUserData();
    setMessage("Đã hủy yêu cầu.");
  };

  const handleReceiveRequest = async (req: RequestRow) => {
    if (!profile) return;

    const { error } = await supabase
      .from("requests")
      .update({
        status: "received",
        staff_action_by: profile.id,
        staff_action_at: new Date().toISOString(),
        resolution_note: actionNote || null,
      })
      .eq("id", req.id);

    if (error) {
      setMessage(`Lỗi tiếp nhận yêu cầu: ${error.message}`);
      return;
    }

    await insertHistory(req.id, "Tiếp nhận yêu cầu", actionNote || "Đã tiếp nhận");
    setActionNote("");
    await loadCurrentUserData();
    setMessage("Đã tiếp nhận yêu cầu.");
  };

  const handleApproveRequest = async (req: RequestRow) => {
    if (!profile) return;

    const { error } = await supabase
      .from("requests")
      .update({
        status: "approved",
        admin_action_by: profile.id,
        admin_action_at: new Date().toISOString(),
        resolution_note: actionNote || null,
      })
      .eq("id", req.id);

    if (error) {
      setMessage(`Lỗi duyệt yêu cầu: ${error.message}`);
      return;
    }

    await insertHistory(req.id, "Admin duyệt yêu cầu", actionNote || "Đã duyệt");
    setActionNote("");
    await loadCurrentUserData();
    setMessage("Đã duyệt yêu cầu.");
  };

  const handleRejectRequest = async (req: RequestRow) => {
    if (!profile) return;

    const { error } = await supabase
      .from("requests")
      .update({
        status: "rejected",
        admin_action_by: profile.id,
        admin_action_at: new Date().toISOString(),
        resolution_note: actionNote || null,
      })
      .eq("id", req.id);

    if (error) {
      setMessage(`Lỗi từ chối yêu cầu: ${error.message}`);
      return;
    }

    await insertHistory(req.id, "Từ chối yêu cầu", actionNote || "Đã từ chối");
    setActionNote("");
    await loadCurrentUserData();
    setMessage("Đã từ chối yêu cầu.");
  };

  const handleCompleteIssueRequest = async (req: RequestRow) => {
    if (!profile) return;

    const currentBalance = getBalanceFor(req.warehouse_id, req.product_id);
    if (currentBalance < req.quantity) {
      setMessage(`Không đủ tồn kho. Hiện còn ${currentBalance}.`);
      return;
    }

    const updateRequestRes = await supabase
      .from("requests")
      .update({
        status: "completed",
        completed_by: profile.id,
        completed_at: new Date().toISOString(),
        resolution_note: actionNote || null,
      })
      .eq("id", req.id);

    if (updateRequestRes.error) {
      setMessage(`Lỗi hoàn tất yêu cầu: ${updateRequestRes.error.message}`);
      return;
    }

    const balanceRes = await upsertInventoryBalance(
      req.warehouse_id,
      req.product_id,
      currentBalance - req.quantity
    );

    if (balanceRes.error) {
      setMessage(`Lỗi cập nhật tồn kho: ${balanceRes.error.message}`);
      return;
    }

    const movementRes = await supabase.from("movements").insert({
      movement_type: "XUAT",
      warehouse_id: req.warehouse_id,
      product_id: req.product_id,
      request_id: req.id,
      quantity: req.quantity,
      issue_type: req.issue_type,
      customer_name: req.customer_name,
      order_code: req.order_code,
      note: actionNote || "Hoàn tất xuất hàng theo yêu cầu",
      created_by: profile.id,
    });

    if (movementRes.error) {
      setMessage(`Lỗi ghi lịch sử xuất kho: ${movementRes.error.message}`);
      return;
    }

    await insertHistory(req.id, "Hoàn tất xuất hàng", actionNote || "Đã hoàn tất");
    setActionNote("");
    await loadCurrentUserData();
    setMessage("Đã hoàn tất xuất kho.");
  };

  const handleCompleteRestockRequest = async (req: RequestRow) => {
    if (!profile) return;

    const defectQty = Number(defectQtyInput || "0");
    if (Number.isNaN(defectQty) || defectQty < 0 || defectQty > req.quantity) {
      setMessage("Số lượng lỗi không hợp lệ.");
      return;
    }

    const goodQty = req.quantity - defectQty;
    const destinationWarehouseId = req.destination_warehouse_id || req.warehouse_id;
    const currentBalance = getBalanceFor(destinationWarehouseId, req.product_id);

    const updateRequestRes = await supabase
      .from("requests")
      .update({
        status: "completed",
        completed_by: profile.id,
        completed_at: new Date().toISOString(),
        defect_quantity: defectQty,
        defect_reason: defectReasonInput || null,
        resolution_note: actionNote || null,
      })
      .eq("id", req.id);

    if (updateRequestRes.error) {
      setMessage(`Lỗi hoàn tất đề xuất nhập: ${updateRequestRes.error.message}`);
      return;
    }

    const balanceRes = await upsertInventoryBalance(
      destinationWarehouseId,
      req.product_id,
      currentBalance + goodQty
    );

    if (balanceRes.error) {
      setMessage(`Lỗi cập nhật tồn kho sau nhập: ${balanceRes.error.message}`);
      return;
    }

    const movementRes = await supabase.from("movements").insert({
      movement_type: "NHAP",
      warehouse_id: destinationWarehouseId,
      product_id: req.product_id,
      request_id: req.id,
      quantity: goodQty,
      note: `Nhập hàng từ ST về NVC${actionNote ? ` · ${actionNote}` : ""}`,
      created_by: profile.id,
    });

    if (movementRes.error) {
      setMessage(`Lỗi ghi lịch sử nhập kho: ${movementRes.error.message}`);
      return;
    }

    if (defectQty > 0) {
      const defectRes = await supabase.from("defect_items").insert({
        warehouse_id: destinationWarehouseId,
        product_id: req.product_id,
        request_id: req.id,
        quantity: defectQty,
        reason: defectReasonInput || null,
        status: "waiting_return",
        note: actionNote || null,
        created_by: profile.id,
      });

      if (defectRes.error) {
        setMessage(`Lỗi ghi nhận hàng lỗi: ${defectRes.error.message}`);
        return;
      }

      await supabase.from("movements").insert({
        movement_type: "HANG_LOI",
        warehouse_id: destinationWarehouseId,
        product_id: req.product_id,
        request_id: req.id,
        quantity: defectQty,
        note: `Chuyển ${defectQty} đơn vị vào khu hàng lỗi`,
        created_by: profile.id,
      });
    }

    await insertHistory(
      req.id,
      "Hoàn tất nhận hàng",
      defectQty > 0
        ? `Hàng tốt: ${goodQty} · Hàng lỗi: ${defectQty}`
        : `Nhận đủ ${goodQty} hàng tốt`
    );

    setActionNote("");
    setDefectQtyInput("0");
    setDefectReasonInput("");
    await loadCurrentUserData();
    setMessage("Đã hoàn tất đề xuất nhập thêm.");
  };

  const handleSaveDefectItem = async (item: DefectItemRow) => {
    const nextStatus = defectStatusDrafts[item.id] || item.status;
    const nextNote = defectNoteDrafts[item.id] ?? item.note ?? "";

    const { error } = await supabase
      .from("defect_items")
      .update({ status: nextStatus, note: nextNote || null })
      .eq("id", item.id);

    if (error) {
      setMessage(`Lỗi cập nhật hàng lỗi: ${error.message}`);
      return;
    }

    await loadCurrentUserData();
    setMessage("Đã cập nhật trạng thái hàng lỗi.");
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();

    if (!productForm.warehouse_code || !productForm.name || !productForm.category) {
      setMessage("Vui lòng nhập đầy đủ mã hàng, tên hàng và danh mục.");
      return;
    }

    const payload = {
      sku: productForm.sku || null,
      warehouse_code: productForm.warehouse_code.trim().toUpperCase(),
      name: productForm.name.trim(),
      product_type: productForm.product_type.trim(),
      category: productForm.category.trim(),
      image_url: productForm.image_url.trim() || null,
      min_stock: Number(productForm.min_stock || 0),
    };

    if (editingProductId) {
      const { error } = await supabase
        .from("products")
        .update(payload)
        .eq("id", editingProductId);

      if (error) {
        setMessage(`Lỗi cập nhật sản phẩm: ${error.message}`);
        return;
      }

      setMessage("Đã cập nhật sản phẩm.");
    } else {
      const { data, error } = await supabase
        .from("products")
        .insert(payload)
        .select("id")
        .single();

      if (error) {
        setMessage(`Lỗi tạo sản phẩm: ${error.message}`);
        return;
      }

      if (nvcWarehouse) {
        await upsertInventoryBalance(nvcWarehouse.id, data.id, 0);
      }

      setMessage("Đã tạo sản phẩm mới.");
    }

    setEditingProductId(null);
    setProductForm(emptyProductForm);
    await loadCurrentUserData();
  };

  const handleEditProduct = (product: Product) => {
    setEditingProductId(product.id);
    setProductForm({
      sku: product.sku || "",
      warehouse_code: product.warehouse_code,
      name: product.name,
      product_type: product.product_type,
      category: product.category,
      image_url: product.image_url || "",
      min_stock: String(product.min_stock || 0),
    });
    setActiveMenu("san_pham");
  };

  const handleReceiveStock = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile) return;

    const quantity = Number(receiveForm.quantity);
    if (!receiveForm.warehouse_id || !receiveForm.product_id || !quantity || quantity <= 0) {
      setMessage("Vui lòng nhập đủ kho, sản phẩm và số lượng nhập.");
      return;
    }

    const currentBalance = getBalanceFor(receiveForm.warehouse_id, receiveForm.product_id);
    const balanceRes = await upsertInventoryBalance(
      receiveForm.warehouse_id,
      receiveForm.product_id,
      currentBalance + quantity
    );

    if (balanceRes.error) {
      setMessage(`Lỗi cập nhật tồn kho: ${balanceRes.error.message}`);
      return;
    }

    const movementRes = await supabase.from("movements").insert({
      movement_type: "NHAP",
      warehouse_id: receiveForm.warehouse_id,
      product_id: receiveForm.product_id,
      quantity,
      note: receiveForm.note || "Nhập kho thủ công",
      created_by: profile.id,
    });

    if (movementRes.error) {
      setMessage(`Lỗi ghi lịch sử nhập kho: ${movementRes.error.message}`);
      return;
    }

    setReceiveForm({ ...emptyStockMovementForm, warehouse_id: nvcWarehouse?.id || "" });
    await loadCurrentUserData();
    setMessage("Đã nhập kho thành công.");
  };

  const handleIssueStock = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile) return;

    const quantity = Number(issueForm.quantity);
    if (!issueForm.warehouse_id || !issueForm.product_id || !quantity || quantity <= 0) {
      setMessage("Vui lòng nhập đủ kho, sản phẩm và số lượng xuất.");
      return;
    }

    const currentBalance = getBalanceFor(issueForm.warehouse_id, issueForm.product_id);
    if (currentBalance < quantity) {
      setMessage(`Không đủ tồn kho. Hiện còn ${currentBalance}.`);
      return;
    }

    const balanceRes = await upsertInventoryBalance(
      issueForm.warehouse_id,
      issueForm.product_id,
      currentBalance - quantity
    );

    if (balanceRes.error) {
      setMessage(`Lỗi cập nhật tồn kho: ${balanceRes.error.message}`);
      return;
    }

    const movementRes = await supabase.from("movements").insert({
      movement_type: "XUAT",
      warehouse_id: issueForm.warehouse_id,
      product_id: issueForm.product_id,
      quantity,
      issue_type: issueForm.issue_type,
      customer_name: issueForm.customer_name || null,
      order_code: issueForm.order_code || null,
      unit_sale_price: Number(issueForm.unit_sale_price || 0) || null,
      estimated_revenue:
        ["Bán sỉ", "Bán lẻ"].includes(issueForm.issue_type)
          ? Number(issueForm.unit_sale_price || 0) * quantity
          : null,
      note: issueForm.note || "Xuất kho thủ công",
      created_by: profile.id,
    });

    if (movementRes.error) {
      setMessage(`Lỗi ghi lịch sử xuất kho: ${movementRes.error.message}`);
      return;
    }

    setIssueForm({ ...emptyIssueStockForm, warehouse_id: nvcWarehouse?.id || "" });
    await loadCurrentUserData();
    setMessage("Đã xuất kho thành công.");
  };

  const handleCountStock = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile) return;

    const actual = Number(countForm.actual_quantity);
    if (!countForm.warehouse_id || !countForm.product_id || Number.isNaN(actual) || actual < 0) {
      setMessage("Vui lòng nhập đủ kho, sản phẩm và số lượng thực tế.");
      return;
    }

    const current = getBalanceFor(countForm.warehouse_id, countForm.product_id);
    const diff = actual - current;

    const balanceRes = await upsertInventoryBalance(
      countForm.warehouse_id,
      countForm.product_id,
      actual
    );

    if (balanceRes.error) {
      setMessage(`Lỗi cập nhật sau kiểm kê: ${balanceRes.error.message}`);
      return;
    }

    const movementRes = await supabase.from("movements").insert({
      movement_type: "KIEM_KE",
      warehouse_id: countForm.warehouse_id,
      product_id: countForm.product_id,
      quantity: diff,
      note: countForm.note || `Điều chỉnh tồn từ ${current} thành ${actual}`,
      created_by: profile.id,
    });

    if (movementRes.error) {
      setMessage(`Lỗi ghi lịch sử kiểm kê: ${movementRes.error.message}`);
      return;
    }

    setCountForm({ ...emptyCountForm, warehouse_id: nvcWarehouse?.id || "" });
    await loadCurrentUserData();
    setMessage("Đã cập nhật kiểm kê.");
  };

  const handleTransferLocation = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile) return;

    if (!transferForm.warehouse_id || !transferForm.product_id || !transferForm.new_location.trim()) {
      setMessage("Vui lòng nhập đủ kho, sản phẩm và vị trí mới.");
      return;
    }

    const locationRes = await upsertStockLocation(
      transferForm.warehouse_id,
      transferForm.product_id,
      transferForm.new_location.trim().toUpperCase()
    );

    if (locationRes.error) {
      setMessage(`Lỗi cập nhật vị trí: ${locationRes.error.message}`);
      return;
    }

    const movementRes = await supabase.from("movements").insert({
      movement_type: "CHUYEN_KHO",
      warehouse_id: transferForm.warehouse_id,
      product_id: transferForm.product_id,
      quantity: 0,
      note:
        transferForm.note || `Cập nhật vị trí thành ${transferForm.new_location.trim().toUpperCase()}`,
      created_by: profile.id,
    });

    if (movementRes.error) {
      setMessage(`Lỗi ghi lịch sử chuyển vị trí: ${movementRes.error.message}`);
      return;
    }

    setTransferForm({ ...emptyTransferLocationForm, warehouse_id: nvcWarehouse?.id || "" });
    await loadCurrentUserData();
    setMessage("Đã cập nhật vị trí hàng hóa.");
  };

  const renderDashboard = () => {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="text-sm text-slate-500">Tổng số kho</div>
            <div className="mt-2 text-3xl font-bold text-slate-900">{dashboardStats.warehouses}</div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="text-sm text-slate-500">Tổng sản phẩm</div>
            <div className="mt-2 text-3xl font-bold text-slate-900">{dashboardStats.products}</div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="text-sm text-slate-500">Tổng số lượng tồn</div>
            <div className="mt-2 text-3xl font-bold text-slate-900">{dashboardStats.totalUnits}</div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="text-sm text-slate-500">Mặt hàng sắp hết</div>
            <div className="mt-2 text-3xl font-bold text-slate-900">{dashboardStats.lowStockCount}</div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="text-sm text-slate-500">Tổng yêu cầu</div>
            <div className="mt-2 text-3xl font-bold text-slate-900">{dashboardStats.requests}</div>
            <div className="mt-1 text-sm text-slate-500">Đang mở: {dashboardStats.pendingRequests}</div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="text-sm text-slate-500">Hàng lỗi</div>
            <div className="mt-2 text-3xl font-bold text-slate-900">{dashboardStats.defects}</div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="text-sm text-slate-500">Người dùng hiện tại</div>
            <div className="mt-2 text-lg font-semibold text-slate-900">{profile?.full_name}</div>
            <div className="text-sm text-slate-500">{roleLabel(profile?.role || "sale")}</div>
          </div>
        </div>
      </div>
    );
  };

  const renderKho = () => {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="text-sm text-slate-500">Số kho đang quản lý</div>
            <div className="mt-2 text-3xl font-bold text-slate-900">{warehouses.length}</div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="text-sm text-slate-500">Kho triển khai giai đoạn đầu</div>
            <div className="mt-2 text-xl font-bold text-slate-900">Kho NVC</div>
            <div className="mt-1 text-sm text-slate-500">Kho tổng ST hiện đóng vai trò kho nguồn restock</div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="text-xl font-semibold text-slate-900">Danh sách kho</h3>
          <p className="mt-1 text-sm text-slate-500">Các kho hiện có trong hệ thống</p>

          <div className="mt-4 space-y-4">
            {warehouses.map((warehouse) => (
              <div key={warehouse.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
                <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                  <div>
                    <div className="text-xl font-semibold text-slate-900">{warehouse.code} - {warehouse.name}</div>
                    <div className="mt-1 text-sm text-slate-500">{warehouse.location_text || "Chưa có mô tả"}</div>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700">
                    {warehouse.code === "NVC" ? "Kho vận hành chính" : "Kho nguồn / hỗ trợ"}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  const renderSanPham = () => {
    return (
      <div className="space-y-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">Tìm kiếm hàng hóa</label>
              <input
                className="w-full rounded-2xl border border-slate-300 px-4 py-3"
                value={inventoryKeyword}
                onChange={(e) => setInventoryKeyword(e.target.value)}
                placeholder="Mã hàng, tên hàng, SKU, vị trí..."
              />
            </div>
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">Lọc theo kho</label>
              <select
                className="w-full rounded-2xl border border-slate-300 px-4 py-3"
                value={inventoryWarehouseFilter}
                onChange={(e) => setInventoryWarehouseFilter(e.target.value)}
              >
                <option value="ALL">Tất cả kho</option>
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.code} - {w.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">
              Có thể xem nhanh mã hàng, tồn hiện tại, tồn tối thiểu và vị trí lưu kho.
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="overflow-x-auto rounded-2xl border border-slate-200">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-left text-slate-600">
                <tr>
                  <th className="px-4 py-3">Mã hàng</th>
                  <th className="px-4 py-3">Tên hàng</th>
                  <th className="px-4 py-3">Danh mục</th>
                  <th className="px-4 py-3">Loại hàng</th>
                  <th className="px-4 py-3">SKU</th>
                  <th className="px-4 py-3">Vị trí</th>
                  <th className="px-4 py-3 text-right">Số lượng tồn</th>
                  <th className="px-4 py-3 text-right">Tồn tối thiểu</th>
                  <th className="px-4 py-3">Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {visibleInventory.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-8 text-center text-slate-500">
                      Chưa có dữ liệu hàng hóa phù hợp.
                    </td>
                  </tr>
                ) : (
                  visibleInventory.map((row) => (
                    <tr key={row.id} className="border-t border-slate-200">
                      <td className="px-4 py-3 font-medium text-slate-900">{row.warehouse_code}</td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => setSelectedProductId(row.id)}
                          className="font-medium text-slate-900 hover:underline"
                        >
                          {row.name}
                        </button>
                      </td>
                      <td className="px-4 py-3">{row.category}</td>
                      <td className="px-4 py-3">{row.product_type}</td>
                      <td className="px-4 py-3">{row.sku || "—"}</td>
                      <td className="px-4 py-3">{row.location_code}</td>
                      <td className="px-4 py-3 text-right font-semibold">{row.quantity}</td>
                      <td className="px-4 py-3 text-right">{row.min_stock}</td>
                      <td className="px-4 py-3">
                        {row.quantity <= row.min_stock ? (
                          <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
                            Sắp hết hàng
                          </span>
                        ) : (
                          <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
                            Ổn định
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  const renderNhapKho = () => {
    if (!canOperateStock) {
      return <div className="rounded-2xl border border-slate-200 bg-white p-5 text-slate-600">Vai trò hiện tại không có quyền nhập kho.</div>;
    }

    return (
      <form onSubmit={handleReceiveStock} className="rounded-2xl border border-slate-200 bg-white p-5">
        <h3 className="text-xl font-semibold text-slate-900">Nhập kho</h3>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">Kho nhập</label>
            <select
              className="w-full rounded-2xl border border-slate-300 px-4 py-3"
              value={receiveForm.warehouse_id}
              onChange={(e) => setReceiveForm((prev) => ({ ...prev, warehouse_id: e.target.value }))}
            >
              <option value="">Chọn kho</option>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>{w.code} - {w.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">Sản phẩm</label>
            <select
              className="w-full rounded-2xl border border-slate-300 px-4 py-3"
              value={receiveForm.product_id}
              onChange={(e) => setReceiveForm((prev) => ({ ...prev, product_id: e.target.value }))}
            >
              <option value="">Chọn sản phẩm</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>{p.warehouse_code} - {p.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">Số lượng nhập</label>
            <input
              type="number"
              min="1"
              className="w-full rounded-2xl border border-slate-300 px-4 py-3"
              value={receiveForm.quantity}
              onChange={(e) => setReceiveForm((prev) => ({ ...prev, quantity: e.target.value }))}
            />
          </div>
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">Ghi chú</label>
            <input
              className="w-full rounded-2xl border border-slate-300 px-4 py-3"
              value={receiveForm.note}
              onChange={(e) => setReceiveForm((prev) => ({ ...prev, note: e.target.value }))}
              placeholder="Ví dụ: nhập từ nhà cung cấp"
            />
          </div>
        </div>
        <div className="mt-4 flex justify-end">
          <button className="rounded-2xl bg-slate-900 px-5 py-3 font-semibold text-white">Xác nhận nhập kho</button>
        </div>
      </form>
    );
  };

  const renderXuatKho = () => {
    if (!canOperateStock) {
      return <div className="rounded-2xl border border-slate-200 bg-white p-5 text-slate-600">Vai trò hiện tại không có quyền xuất kho.</div>;
    }

    const estimatedRevenue = ["Bán sỉ", "Bán lẻ"].includes(issueForm.issue_type)
      ? Number(issueForm.unit_sale_price || 0) * Number(issueForm.quantity || 0)
      : 0;

    return (
      <form onSubmit={handleIssueStock} className="rounded-2xl border border-slate-200 bg-white p-5">
        <h3 className="text-xl font-semibold text-slate-900">Xuất kho</h3>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">Kho xuất</label>
            <select
              className="w-full rounded-2xl border border-slate-300 px-4 py-3"
              value={issueForm.warehouse_id}
              onChange={(e) => setIssueForm((prev) => ({ ...prev, warehouse_id: e.target.value }))}
            >
              <option value="">Chọn kho</option>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>{w.code} - {w.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">Sản phẩm</label>
            <select
              className="w-full rounded-2xl border border-slate-300 px-4 py-3"
              value={issueForm.product_id}
              onChange={(e) => setIssueForm((prev) => ({ ...prev, product_id: e.target.value }))}
            >
              <option value="">Chọn sản phẩm</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>{p.warehouse_code} - {p.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">Số lượng xuất</label>
            <input
              type="number"
              min="1"
              className="w-full rounded-2xl border border-slate-300 px-4 py-3"
              value={issueForm.quantity}
              onChange={(e) => setIssueForm((prev) => ({ ...prev, quantity: e.target.value }))}
            />
          </div>
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">Loại xuất</label>
            <select
              className="w-full rounded-2xl border border-slate-300 px-4 py-3"
              value={issueForm.issue_type}
              onChange={(e) => setIssueForm((prev) => ({ ...prev, issue_type: e.target.value }))}
            >
              <option>Bán sỉ</option>
              <option>Bán lẻ</option>
              <option>Nội bộ</option>
              <option>Khác</option>
            </select>
          </div>
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">Khách / đại lý</label>
            <input
              className="w-full rounded-2xl border border-slate-300 px-4 py-3"
              value={issueForm.customer_name}
              onChange={(e) => setIssueForm((prev) => ({ ...prev, customer_name: e.target.value }))}
            />
          </div>
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">Mã đơn</label>
            <input
              className="w-full rounded-2xl border border-slate-300 px-4 py-3"
              value={issueForm.order_code}
              onChange={(e) => setIssueForm((prev) => ({ ...prev, order_code: e.target.value.toUpperCase() }))}
            />
          </div>
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">Đơn giá</label>
            <input
              type="number"
              min="0"
              className="w-full rounded-2xl border border-slate-300 px-4 py-3"
              value={issueForm.unit_sale_price}
              onChange={(e) => setIssueForm((prev) => ({ ...prev, unit_sale_price: e.target.value }))}
            />
          </div>
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">Doanh thu tạm tính</label>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-900">
              {currency(estimatedRevenue)}
            </div>
          </div>
          <div className="md:col-span-2 xl:col-span-4">
            <label className="mb-2 block text-sm font-medium text-slate-700">Ghi chú</label>
            <textarea
              className="min-h-[100px] w-full rounded-2xl border border-slate-300 px-4 py-3"
              value={issueForm.note}
              onChange={(e) => setIssueForm((prev) => ({ ...prev, note: e.target.value }))}
            />
          </div>
        </div>
        <div className="mt-4 flex justify-end">
          <button className="rounded-2xl bg-slate-900 px-5 py-3 font-semibold text-white">Xác nhận xuất kho</button>
        </div>
      </form>
    );
  };

  const renderKiemKe = () => {
    if (!canOperateStock) {
      return <div className="rounded-2xl border border-slate-200 bg-white p-5 text-slate-600">Vai trò hiện tại không có quyền kiểm kê.</div>;
    }

    return (
      <form onSubmit={handleCountStock} className="rounded-2xl border border-slate-200 bg-white p-5">
        <h3 className="text-xl font-semibold text-slate-900">Kiểm kê</h3>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">Kho</label>
            <select
              className="w-full rounded-2xl border border-slate-300 px-4 py-3"
              value={countForm.warehouse_id}
              onChange={(e) => setCountForm((prev) => ({ ...prev, warehouse_id: e.target.value }))}
            >
              <option value="">Chọn kho</option>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>{w.code} - {w.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">Sản phẩm</label>
            <select
              className="w-full rounded-2xl border border-slate-300 px-4 py-3"
              value={countForm.product_id}
              onChange={(e) => setCountForm((prev) => ({ ...prev, product_id: e.target.value }))}
            >
              <option value="">Chọn sản phẩm</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>{p.warehouse_code} - {p.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">Số lượng thực tế</label>
            <input
              type="number"
              min="0"
              className="w-full rounded-2xl border border-slate-300 px-4 py-3"
              value={countForm.actual_quantity}
              onChange={(e) => setCountForm((prev) => ({ ...prev, actual_quantity: e.target.value }))}
            />
          </div>
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">Ghi chú</label>
            <input
              className="w-full rounded-2xl border border-slate-300 px-4 py-3"
              value={countForm.note}
              onChange={(e) => setCountForm((prev) => ({ ...prev, note: e.target.value }))}
            />
          </div>
        </div>
        <div className="mt-4 flex justify-end">
          <button className="rounded-2xl bg-slate-900 px-5 py-3 font-semibold text-white">Cập nhật kiểm kê</button>
        </div>
      </form>
    );
  };

  const renderChuyenViTri = () => {
    if (!canOperateStock) {
      return <div className="rounded-2xl border border-slate-200 bg-white p-5 text-slate-600">Vai trò hiện tại không có quyền chuyển vị trí.</div>;
    }

    return (
      <div className="space-y-6">
        <form onSubmit={handleTransferLocation} className="rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="text-xl font-semibold text-slate-900">Chuyển vị trí hàng hóa</h3>
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">Kho</label>
              <select
                className="w-full rounded-2xl border border-slate-300 px-4 py-3"
                value={transferForm.warehouse_id}
                onChange={(e) => setTransferForm((prev) => ({ ...prev, warehouse_id: e.target.value }))}
              >
                <option value="">Chọn kho</option>
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>{w.code} - {w.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">Sản phẩm</label>
              <select
                className="w-full rounded-2xl border border-slate-300 px-4 py-3"
                value={transferForm.product_id}
                onChange={(e) => setTransferForm((prev) => ({ ...prev, product_id: e.target.value }))}
              >
                <option value="">Chọn sản phẩm</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>{p.warehouse_code} - {p.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">Vị trí mới</label>
              <input
                className="w-full rounded-2xl border border-slate-300 px-4 py-3"
                value={transferForm.new_location}
                onChange={(e) => setTransferForm((prev) => ({ ...prev, new_location: e.target.value.toUpperCase() }))}
                placeholder="A1 / B2 / K3"
              />
            </div>
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">Ghi chú</label>
              <input
                className="w-full rounded-2xl border border-slate-300 px-4 py-3"
                value={transferForm.note}
                onChange={(e) => setTransferForm((prev) => ({ ...prev, note: e.target.value }))}
              />
            </div>
          </div>
          <div className="mt-4 flex justify-end">
            <button className="rounded-2xl bg-slate-900 px-5 py-3 font-semibold text-white">Xác nhận chuyển vị trí</button>
          </div>
        </form>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="text-xl font-semibold text-slate-900">Sửa vị trí nhanh</h3>
          <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-200">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-left text-slate-600">
                <tr>
                  <th className="px-4 py-3">Mã hàng</th>
                  <th className="px-4 py-3">Tên hàng</th>
                  <th className="px-4 py-3">Vị trí hiện tại</th>
                  <th className="px-4 py-3">Vị trí mới</th>
                  <th className="px-4 py-3">Lưu</th>
                </tr>
              </thead>
              <tbody>
                {inventoryRows.map((row) => (
                  <tr key={row.id} className="border-t border-slate-200">
                    <td className="px-4 py-3 font-medium text-slate-900">{row.warehouse_code}</td>
                    <td className="px-4 py-3">{row.name}</td>
                    <td className="px-4 py-3">{row.location_code}</td>
                    <td className="px-4 py-3">
                      <input
                        className="w-32 rounded-xl border border-slate-300 px-3 py-2"
                        value={locationDrafts[row.id] ?? row.location_code}
                        onChange={(e) =>
                          setLocationDrafts((prev) => ({
                            ...prev,
                            [row.id]: e.target.value.toUpperCase(),
                          }))
                        }
                      />
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={async () => {
                          if (!nvcWarehouse) return;
                          const nextLocation = locationDrafts[row.id] ?? row.location_code;
                          const res = await upsertStockLocation(nvcWarehouse.id, row.id, nextLocation);
                          if (res.error) {
                            setMessage(`Lỗi cập nhật vị trí: ${res.error.message}`);
                            return;
                          }
                          if (profile) {
                            await supabase.from("movements").insert({
                              movement_type: "CHUYEN_KHO",
                              warehouse_id: nvcWarehouse.id,
                              product_id: row.id,
                              quantity: 0,
                              note: `Cập nhật vị trí thành ${nextLocation}`,
                              created_by: profile.id,
                            });
                          }
                          await loadCurrentUserData();
                          setMessage("Đã lưu vị trí mới.");
                        }}
                        className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
                      >
                        Lưu vị trí
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  const renderYeuCau = () => {
    return (
      <div className="space-y-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <form onSubmit={handleCreateOrUpdateRequest} className="grid flex-1 grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
              {profile?.role !== "sale" ? (
                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">Loại yêu cầu</label>
                  <select
                    className="w-full rounded-2xl border border-slate-300 px-4 py-3"
                    value={requestForm.request_type}
                    onChange={(e) =>
                      setRequestForm((prev) => ({
                        ...prev,
                        request_type: e.target.value as RequestType,
                      }))
                    }
                  >
                    <option value="issue_request">Yêu cầu xuất hàng</option>
                    {(profile?.role === "staff" || profile?.role === "admin") && (
                      <option value="restock_request">Đề xuất nhập thêm ST → NVC</option>
                    )}
                  </select>
                </div>
              ) : null}

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">Sản phẩm</label>
                <select
                  className="w-full rounded-2xl border border-slate-300 px-4 py-3"
                  value={requestForm.product_id}
                  onChange={(e) => setRequestForm((prev) => ({ ...prev, product_id: e.target.value }))}
                >
                  <option value="">Chọn sản phẩm</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>{p.warehouse_code} - {p.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">Số lượng</label>
                <input
                  type="number"
                  min="1"
                  className="w-full rounded-2xl border border-slate-300 px-4 py-3"
                  value={requestForm.quantity}
                  onChange={(e) => setRequestForm((prev) => ({ ...prev, quantity: e.target.value }))}
                />
              </div>

              {requestForm.request_type === "issue_request" ? (
                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">Loại xuất</label>
                  <select
                    className="w-full rounded-2xl border border-slate-300 px-4 py-3"
                    value={requestForm.issue_type}
                    onChange={(e) => setRequestForm((prev) => ({ ...prev, issue_type: e.target.value }))}
                  >
                    <option>Bán sỉ</option>
                    <option>Bán lẻ</option>
                    <option>Nội bộ</option>
                    <option>Khác</option>
                  </select>
                </div>
              ) : (
                <>
                  <div>
                    <label className="mb-2 block text-sm font-medium text-slate-700">Kho nguồn</label>
                    <select
                      className="w-full rounded-2xl border border-slate-300 px-4 py-3"
                      value={requestForm.source_warehouse_id}
                      onChange={(e) =>
                        setRequestForm((prev) => ({ ...prev, source_warehouse_id: e.target.value }))
                      }
                    >
                      <option value="">Chọn kho nguồn</option>
                      {warehouses.map((w) => (
                        <option key={w.id} value={w.id}>{w.code} - {w.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-2 block text-sm font-medium text-slate-700">Kho đích</label>
                    <select
                      className="w-full rounded-2xl border border-slate-300 px-4 py-3"
                      value={requestForm.destination_warehouse_id}
                      onChange={(e) =>
                        setRequestForm((prev) => ({ ...prev, destination_warehouse_id: e.target.value }))
                      }
                    >
                      <option value="">Chọn kho đích</option>
                      {warehouses.map((w) => (
                        <option key={w.id} value={w.id}>{w.code} - {w.name}</option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              {requestForm.request_type === "issue_request" ? (
                <>
                  <div>
                    <label className="mb-2 block text-sm font-medium text-slate-700">Khách / đại lý</label>
                    <input
                      className="w-full rounded-2xl border border-slate-300 px-4 py-3"
                      value={requestForm.customer_name}
                      onChange={(e) => setRequestForm((prev) => ({ ...prev, customer_name: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label className="mb-2 block text-sm font-medium text-slate-700">Mã đơn</label>
                    <input
                      className="w-full rounded-2xl border border-slate-300 px-4 py-3"
                      value={requestForm.order_code}
                      onChange={(e) => setRequestForm((prev) => ({ ...prev, order_code: e.target.value.toUpperCase() }))}
                    />
                  </div>
                </>
              ) : null}

              <div className="md:col-span-2 xl:col-span-4">
                <label className="mb-2 block text-sm font-medium text-slate-700">Ghi chú</label>
                <textarea
                  className="min-h-[100px] w-full rounded-2xl border border-slate-300 px-4 py-3"
                  value={requestForm.note}
                  onChange={(e) => setRequestForm((prev) => ({ ...prev, note: e.target.value }))}
                />
              </div>

              <div className="md:col-span-2 xl:col-span-4 flex gap-3">
                <button className="rounded-2xl bg-slate-900 px-5 py-3 font-semibold text-white">
                  {editingRequestId ? "Lưu cập nhật" : "Tạo yêu cầu"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingRequestId(null);
                    setRequestForm({
                      ...emptyRequestForm,
                      warehouse_id: nvcWarehouse?.id || "",
                      source_warehouse_id: stWarehouse?.id || "",
                      destination_warehouse_id: nvcWarehouse?.id || "",
                    });
                  }}
                  className="rounded-2xl border border-slate-300 px-5 py-3 font-medium text-slate-700"
                >
                  Reset form
                </button>
              </div>
            </form>

            <div className="w-full rounded-2xl bg-slate-50 p-4 text-sm text-slate-600 lg:max-w-sm">
              {profile?.role === "sale"
                ? "Sale được tạo, sửa, hủy yêu cầu khi còn ở trạng thái mới tạo."
                : "Staff/Admin nhìn thấy toàn bộ yêu cầu và xử lý theo vai trò."}
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="mb-4 grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">Trạng thái</label>
              <select
                className="w-full rounded-2xl border border-slate-300 px-4 py-3"
                value={requestStatusFilter}
                onChange={(e) => setRequestStatusFilter(e.target.value as "ALL" | RequestStatus)}
              >
                <option value="ALL">Tất cả</option>
                <option value="submitted">Mới tạo</option>
                <option value="received">Đã tiếp nhận</option>
                <option value="pending_admin">Chờ admin duyệt</option>
                <option value="approved">Đã duyệt</option>
                <option value="completed">Hoàn tất</option>
                <option value="rejected">Đã từ chối</option>
                <option value="cancelled">Đã hủy</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="mb-2 block text-sm font-medium text-slate-700">Tìm kiếm yêu cầu</label>
              <input
                className="w-full rounded-2xl border border-slate-300 px-4 py-3"
                value={requestKeyword}
                onChange={(e) => setRequestKeyword(e.target.value)}
                placeholder="Mã yêu cầu, mã hàng, khách hàng..."
              />
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-left text-slate-600">
                <tr>
                  <th className="px-4 py-3">Mã yêu cầu</th>
                  <th className="px-4 py-3">Loại</th>
                  <th className="px-4 py-3">Hàng hóa</th>
                  <th className="px-4 py-3">Số lượng</th>
                  <th className="px-4 py-3">Người tạo</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-4 py-3">Thời gian</th>
                  <th className="px-4 py-3">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {visibleRequests.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-slate-500">Chưa có yêu cầu nào.</td>
                  </tr>
                ) : (
                  visibleRequests.map((req) => {
                    const product = productById[req.product_id];
                    const canSaleEdit =
                      profile?.role === "sale" &&
                      req.created_by === profile.id &&
                      req.status === "submitted";
                    const canStaffReceive =
                      profile?.role === "staff" &&
                      req.request_type === "issue_request" &&
                      req.status === "submitted";
                    const canStaffCompleteIssue =
                      profile?.role === "staff" &&
                      req.request_type === "issue_request" &&
                      ["submitted", "received", "approved"].includes(req.status);
                    const canAdminApprove =
                      profile?.role === "admin" &&
                      ["submitted", "received", "pending_admin"].includes(req.status);
                    const canAdminReject =
                      profile?.role === "admin" &&
                      ["submitted", "received", "pending_admin", "approved"].includes(req.status);
                    const canStaffCompleteRestock =
                      profile?.role === "staff" &&
                      req.request_type === "restock_request" &&
                      req.status === "approved";

                    return (
                      <tr key={req.id} className="border-t border-slate-200">
                        <td className="px-4 py-3 font-medium text-slate-900">{req.request_code}</td>
                        <td className="px-4 py-3">
                          {req.request_type === "restock_request" ? "Nhập thêm ST → NVC" : "Xuất hàng"}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900">{product?.warehouse_code || "—"}</div>
                          <div className="text-slate-500">{product?.name || "—"}</div>
                        </td>
                        <td className="px-4 py-3 font-semibold">{req.quantity}</td>
                        <td className="px-4 py-3">{req.created_by === profile?.id ? "Bạn" : "Người khác"}</td>
                        <td className="px-4 py-3">
                          <span className={cls("rounded-full px-3 py-1 text-xs font-semibold", requestStatusClass(req.status))}>
                            {requestStatusLabel(req.status)}
                          </span>
                        </td>
                        <td className="px-4 py-3">{formatDateTime(req.created_at)}</td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-2">
                            <button
                              onClick={() => {
                                setSelectedRequestId(req.id);
                                setActionNote(req.resolution_note || "");
                                setDefectQtyInput(String(req.defect_quantity || 0));
                                setDefectReasonInput(req.defect_reason || "");
                              }}
                              className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700"
                            >
                              Xem
                            </button>
                            {canSaleEdit ? (
                              <button
                                onClick={() => handleEditRequest(req)}
                                className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700"
                              >
                                Sửa
                              </button>
                            ) : null}
                            {canSaleEdit ? (
                              <button
                                onClick={() => handleCancelRequest(req)}
                                className="rounded-xl border border-rose-300 px-3 py-2 text-xs font-medium text-rose-700"
                              >
                                Hủy
                              </button>
                            ) : null}
                            {canStaffReceive ? (
                              <button
                                onClick={() => {
                                  setSelectedRequestId(req.id);
                                  setActionNote(req.resolution_note || "");
                                }}
                                className="rounded-xl bg-violet-600 px-3 py-2 text-xs font-medium text-white"
                              >
                                Tiếp nhận
                              </button>
                            ) : null}
                            {canAdminApprove ? (
                              <button
                                onClick={() => {
                                  setSelectedRequestId(req.id);
                                  setActionNote(req.resolution_note || "");
                                }}
                                className="rounded-xl bg-emerald-600 px-3 py-2 text-xs font-medium text-white"
                              >
                                Duyệt
                              </button>
                            ) : null}
                            {canStaffCompleteIssue || canStaffCompleteRestock ? (
                              <button
                                onClick={() => {
                                  setSelectedRequestId(req.id);
                                  setActionNote(req.resolution_note || "");
                                  setDefectQtyInput(String(req.defect_quantity || 0));
                                  setDefectReasonInput(req.defect_reason || "");
                                }}
                                className="rounded-xl bg-slate-900 px-3 py-2 text-xs font-medium text-white"
                              >
                                Hoàn tất
                              </button>
                            ) : null}
                            {canAdminReject ? (
                              <button
                                onClick={() => {
                                  setSelectedRequestId(req.id);
                                  setActionNote(req.resolution_note || "");
                                }}
                                className="rounded-xl border border-rose-300 px-3 py-2 text-xs font-medium text-rose-700"
                              >
                                Từ chối
                              </button>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {selectedRequest ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="mb-4 flex items-center justify-between gap-4">
              <div>
                <h3 className="text-xl font-semibold text-slate-900">Chi tiết yêu cầu: {selectedRequest.request_code}</h3>
                <p className="text-sm text-slate-500">{selectedRequest.request_type === "restock_request" ? "Luồng ST → NVC" : "Yêu cầu xuất hàng"}</p>
              </div>
              <button
                onClick={() => {
                  setSelectedRequestId(null);
                  setActionNote("");
                  setDefectQtyInput("0");
                  setDefectReasonInput("");
                }}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
              >
                Đóng
              </button>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 p-4">
                <div className="grid gap-3 md:grid-cols-2 text-sm">
                  <div>
                    <div className="text-slate-500">Hàng hóa</div>
                    <div className="font-semibold text-slate-900">
                      {productById[selectedRequest.product_id]?.warehouse_code} - {productById[selectedRequest.product_id]?.name}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Số lượng</div>
                    <div className="font-semibold text-slate-900">{selectedRequest.quantity}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Kho</div>
                    <div className="font-semibold text-slate-900">
                      {warehouseById[selectedRequest.warehouse_id]?.code} - {warehouseById[selectedRequest.warehouse_id]?.name}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Trạng thái</div>
                    <div className="font-semibold text-slate-900">{requestStatusLabel(selectedRequest.status)}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Khách / đại lý</div>
                    <div className="font-semibold text-slate-900">{selectedRequest.customer_name || "—"}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Mã đơn</div>
                    <div className="font-semibold text-slate-900">{selectedRequest.order_code || "—"}</div>
                  </div>
                  <div className="md:col-span-2">
                    <div className="text-slate-500">Ghi chú</div>
                    <div className="font-semibold text-slate-900">{selectedRequest.note || "—"}</div>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 p-4">
                <label className="mb-2 block text-sm font-medium text-slate-700">Ghi chú xử lý</label>
                <textarea
                  className="min-h-[100px] w-full rounded-2xl border border-slate-300 px-4 py-3"
                  value={actionNote}
                  onChange={(e) => setActionNote(e.target.value)}
                />

                {selectedRequest.request_type === "restock_request" ? (
                  <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div>
                      <label className="mb-2 block text-sm font-medium text-slate-700">Số lượng lỗi khi nhận</label>
                      <input
                        type="number"
                        min="0"
                        className="w-full rounded-2xl border border-slate-300 px-4 py-3"
                        value={defectQtyInput}
                        onChange={(e) => setDefectQtyInput(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="mb-2 block text-sm font-medium text-slate-700">Lý do lỗi</label>
                      <input
                        className="w-full rounded-2xl border border-slate-300 px-4 py-3"
                        value={defectReasonInput}
                        onChange={(e) => setDefectReasonInput(e.target.value)}
                      />
                    </div>
                  </div>
                ) : null}

                <div className="mt-4 flex flex-wrap gap-3">
                  {profile?.role === "staff" && selectedRequest.request_type === "issue_request" && selectedRequest.status === "submitted" ? (
                    <button onClick={() => handleReceiveRequest(selectedRequest)} className="rounded-2xl bg-violet-600 px-4 py-3 font-semibold text-white">Tiếp nhận</button>
                  ) : null}
                  {profile?.role === "admin" && ["submitted", "received", "pending_admin"].includes(selectedRequest.status) ? (
                    <button onClick={() => handleApproveRequest(selectedRequest)} className="rounded-2xl bg-emerald-600 px-4 py-3 font-semibold text-white">Duyệt</button>
                  ) : null}
                  {profile?.role === "admin" && ["submitted", "received", "pending_admin", "approved"].includes(selectedRequest.status) ? (
                    <button onClick={() => handleRejectRequest(selectedRequest)} className="rounded-2xl border border-rose-300 px-4 py-3 font-semibold text-rose-700">Từ chối</button>
                  ) : null}
                  {profile?.role === "staff" && selectedRequest.request_type === "issue_request" && ["submitted", "received", "approved"].includes(selectedRequest.status) ? (
                    <button onClick={() => handleCompleteIssueRequest(selectedRequest)} className="rounded-2xl bg-slate-900 px-4 py-3 font-semibold text-white">Hoàn tất xuất</button>
                  ) : null}
                  {profile?.role === "staff" && selectedRequest.request_type === "restock_request" && selectedRequest.status === "approved" ? (
                    <button onClick={() => handleCompleteRestockRequest(selectedRequest)} className="rounded-2xl bg-slate-900 px-4 py-3 font-semibold text-white">Xác nhận đã nhận hàng</button>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="mt-6 rounded-2xl border border-slate-200 p-4">
              <h4 className="mb-3 text-lg font-semibold text-slate-900">Timeline</h4>
              <div className="space-y-3">
                {selectedRequestHistory.length === 0 ? (
                  <div className="text-sm text-slate-500">Chưa có lịch sử.</div>
                ) : (
                  selectedRequestHistory.map((item) => (
                    <div key={item.id} className="rounded-2xl bg-slate-50 p-4">
                      <div className="flex items-center justify-between gap-4">
                        <div className="font-medium text-slate-900">{item.action_label}</div>
                        <div className="text-xs text-slate-500">{formatDateTime(item.created_at)}</div>
                      </div>
                      <div className="mt-1 text-sm text-slate-500">{item.actor_name_snapshot}</div>
                      <div className="mt-2 text-sm text-slate-700">{item.note || "Không có ghi chú"}</div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        ) : null}
      </div>
    );
  };

  const renderHangLoi = () => {
    if (!canSeeDefects) {
      return <div className="rounded-2xl border border-slate-200 bg-white p-5 text-slate-600">Vai trò hiện tại không có quyền xem khu hàng lỗi.</div>;
    }

    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="text-sm text-slate-500">Tổng case hàng lỗi</div>
            <div className="mt-2 text-3xl font-bold text-slate-900">{defectItems.length}</div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="text-sm text-slate-500">Chờ xử lý</div>
            <div className="mt-2 text-3xl font-bold text-slate-900">{defectItems.filter((d) => d.status === "waiting_return").length}</div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="text-sm text-slate-500">Đã thanh lý / tiêu hủy</div>
            <div className="mt-2 text-3xl font-bold text-slate-900">
              {defectItems.filter((d) => ["liquidation", "disposal"].includes(d.status)).length}
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="overflow-x-auto rounded-2xl border border-slate-200">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-left text-slate-600">
                <tr>
                  <th className="px-4 py-3">Sản phẩm</th>
                  <th className="px-4 py-3">Kho</th>
                  <th className="px-4 py-3">Số lượng lỗi</th>
                  <th className="px-4 py-3">Lý do</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-4 py-3">Ghi chú</th>
                  <th className="px-4 py-3">Tạo lúc</th>
                  <th className="px-4 py-3">Lưu</th>
                </tr>
              </thead>
              <tbody>
                {defectItems.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-slate-500">Chưa có dữ liệu hàng lỗi.</td>
                  </tr>
                ) : (
                  defectItems.map((item) => (
                    <tr key={item.id} className="border-t border-slate-200">
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{productById[item.product_id]?.warehouse_code || "—"}</div>
                        <div className="text-slate-500">{productById[item.product_id]?.name || "—"}</div>
                      </td>
                      <td className="px-4 py-3">{warehouseById[item.warehouse_id]?.code} - {warehouseById[item.warehouse_id]?.name}</td>
                      <td className="px-4 py-3 font-semibold">{item.quantity}</td>
                      <td className="px-4 py-3">{item.reason || "—"}</td>
                      <td className="px-4 py-3">
                        <select
                          className="rounded-xl border border-slate-300 px-3 py-2"
                          value={defectStatusDrafts[item.id] || item.status}
                          onChange={(e) =>
                            setDefectStatusDrafts((prev) => ({ ...prev, [item.id]: e.target.value as DefectStatus }))
                          }
                        >
                          <option value="waiting_return">{defectStatusLabel("waiting_return")}</option>
                          <option value="liquidation">{defectStatusLabel("liquidation")}</option>
                          <option value="disposal">{defectStatusLabel("disposal")}</option>
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <input
                          className="w-full rounded-xl border border-slate-300 px-3 py-2"
                          value={defectNoteDrafts[item.id] ?? item.note ?? ""}
                          onChange={(e) =>
                            setDefectNoteDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                          }
                        />
                      </td>
                      <td className="px-4 py-3">{formatDateTime(item.created_at)}</td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => handleSaveDefectItem(item)}
                          className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
                        >
                          Lưu
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  const renderLichSu = () => {
    if (!canSeeHistory) {
      return <div className="rounded-2xl border border-slate-200 bg-white p-5 text-slate-600">Vai trò hiện tại không có quyền xem lịch sử giao dịch.</div>;
    }

    return (
      <div className="space-y-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <label className="mb-2 block text-sm font-medium text-slate-700">Tìm trong lịch sử giao dịch</label>
          <input
            className="w-full rounded-2xl border border-slate-300 px-4 py-3"
            value={historyKeyword}
            onChange={(e) => setHistoryKeyword(e.target.value)}
            placeholder="Mã hàng, tên hàng, kho, ghi chú..."
          />
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="mb-4 text-xl font-semibold text-slate-900">Lịch sử giao dịch kho</h3>
          <div className="overflow-x-auto rounded-2xl border border-slate-200">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-left text-slate-600">
                <tr>
                  <th className="px-4 py-3">Thời gian</th>
                  <th className="px-4 py-3">Loại</th>
                  <th className="px-4 py-3">Hàng hóa</th>
                  <th className="px-4 py-3">Kho</th>
                  <th className="px-4 py-3">Số lượng</th>
                  <th className="px-4 py-3">Ghi chú</th>
                </tr>
              </thead>
              <tbody>
                {visibleMovements.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">Chưa có giao dịch nào.</td>
                  </tr>
                ) : (
                  visibleMovements.map((m) => (
                    <tr key={m.id} className="border-t border-slate-200">
                      <td className="px-4 py-3">{formatDateTime(m.created_at)}</td>
                      <td className="px-4 py-3 font-medium">{movementTypeLabel(m.movement_type)}</td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{productById[m.product_id]?.warehouse_code || "—"}</div>
                        <div className="text-slate-500">{productById[m.product_id]?.name || "—"}</div>
                      </td>
                      <td className="px-4 py-3">{warehouseById[m.warehouse_id]?.code} - {warehouseById[m.warehouse_id]?.name}</td>
                      <td className="px-4 py-3 font-semibold">{m.quantity}</td>
                      <td className="px-4 py-3">{m.note || "—"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="mb-4 text-xl font-semibold text-slate-900">Timeline yêu cầu</h3>
          <div className="overflow-x-auto rounded-2xl border border-slate-200">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-left text-slate-600">
                <tr>
                  <th className="px-4 py-3">Thời gian</th>
                  <th className="px-4 py-3">Yêu cầu</th>
                  <th className="px-4 py-3">Hành động</th>
                  <th className="px-4 py-3">Người thao tác</th>
                  <th className="px-4 py-3">Ghi chú</th>
                </tr>
              </thead>
              <tbody>
                {requestHistory.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-500">Chưa có timeline yêu cầu.</td>
                  </tr>
                ) : (
                  requestHistory.map((h) => {
                    const req = requests.find((r) => r.id === h.request_id);
                    return (
                      <tr key={h.id} className="border-t border-slate-200">
                        <td className="px-4 py-3">{formatDateTime(h.created_at)}</td>
                        <td className="px-4 py-3 font-medium">{req?.request_code || h.request_id}</td>
                        <td className="px-4 py-3">{h.action_label}</td>
                        <td className="px-4 py-3">{h.actor_name_snapshot}</td>
                        <td className="px-4 py-3">{h.note || "—"}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  const renderMainContent = () => {
    if (activeMenu === "dashboard") return renderDashboard();
    if (activeMenu === "kho") return renderKho();
    if (activeMenu === "san_pham") return renderSanPham();
    if (activeMenu === "nhap_kho") return renderNhapKho();
    if (activeMenu === "xuat_kho") return renderXuatKho();
    if (activeMenu === "kiem_ke") return renderKiemKe();
    if (activeMenu === "chuyen_vi_tri") return renderChuyenViTri();
    if (activeMenu === "yeu_cau") return renderYeuCau();
    if (activeMenu === "hang_loi") return renderHangLoi();
    return renderLichSu();
  };

  if (checkingSession) {
    return (
      <main className="min-h-screen bg-slate-50 p-8">
        <div className="mx-auto max-w-xl rounded-3xl bg-white p-8 shadow-sm">
          <h1 className="text-3xl font-bold text-slate-900">Quản lý Kho Libra Pet</h1>
          <p className="mt-4 text-slate-600">Đang kiểm tra phiên đăng nhập...</p>
        </div>
      </main>
    );
  }

  if (!profile) {
    return (
      <main className="min-h-screen bg-slate-50 p-8">
        <div className="mx-auto max-w-xl rounded-3xl bg-white p-8 shadow-sm">
          <h1 className="text-3xl font-bold text-slate-900">Quản lý Kho Libra Pet</h1>
          <p className="mt-2 text-slate-500">Đăng nhập hệ thống</p>

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">Email</label>
              <input
                className="w-full rounded-2xl border border-slate-300 px-4 py-3 outline-none"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Nhập email"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">Mật khẩu</label>
              <input
                type="password"
                className="w-full rounded-2xl border border-slate-300 px-4 py-3 outline-none"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Nhập mật khẩu"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-2xl bg-slate-900 px-4 py-3 font-semibold text-white"
            >
              {loading ? "Đang đăng nhập..." : "Đăng nhập"}
            </button>
          </form>

          {message ? (
            <div className="mt-6 rounded-2xl bg-slate-100 p-4 text-slate-700">{message}</div>
          ) : null}
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-100">
      <div className="grid min-h-screen grid-cols-1 md:grid-cols-[260px_1fr]">
        <aside className="border-r border-slate-200 bg-slate-900 p-5 text-white">
          <div>
            <h1 className="text-2xl font-bold">Libra Pet</h1>
            <p className="mt-1 text-sm text-slate-300">Quản lý kho</p>
          </div>

          <div className="mt-8 rounded-2xl bg-slate-800 p-4">
            <div className="font-semibold">{profile.full_name}</div>
            <div className="text-sm text-slate-300">{roleLabel(profile.role)}</div>
            <div className="mt-1 break-all text-xs text-slate-400">{userEmail}</div>
          </div>

          <nav className="mt-8 space-y-2">
            {[
              ["dashboard", "Dashboard"],
              ["kho", "Kho"],
              ["san_pham", "Danh mục hàng / Tồn kho"],
              ...(canOperateStock ? [["nhap_kho", "Nhập kho"]] : []),
              ...(canOperateStock ? [["xuat_kho", "Xuất kho"]] : []),
              ...(canOperateStock ? [["kiem_ke", "Kiểm kê"]] : []),
              ...(canOperateStock ? [["chuyen_vi_tri", "Chuyển vị trí"]] : []),
              ["yeu_cau", "Yêu cầu"],
              ...(canSeeDefects ? [["hang_loi", "Hàng lỗi"]] : []),
              ...(canSeeHistory ? [["lich_su", "Lịch sử giao dịch"]] : []),
            ].map(([key, label]) => (
              <button
                key={key}
                onClick={() => setActiveMenu(key as MenuKey)}
                className={cls(
                  "w-full rounded-2xl px-4 py-3 text-left transition",
                  activeMenu === key
                    ? "bg-white text-slate-900"
                    : "bg-slate-800 text-slate-200 hover:bg-slate-700"
                )}
              >
                {label}
              </button>
            ))}
          </nav>
        </aside>

        <section className="p-6 md:p-8">
          <div className="mb-6 flex items-center justify-between rounded-3xl bg-white px-6 py-4 shadow-sm">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">Quản lý Kho Libra Pet</h2>
              <p className="text-sm text-slate-500">Xin chào, {profile.full_name}</p>
            </div>
            <button
              onClick={handleLogout}
              className="rounded-2xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Đăng xuất
            </button>
          </div>

          {message ? (
            <div className="mb-6 rounded-2xl bg-white p-4 text-slate-700 shadow-sm">{message}</div>
          ) : null}

          {renderMainContent()}
        </section>
      </div>
    </main>
  );
}
