-- CT-01, việc 1d. BƯỚC 2: đổi dữ liệu trong lúc trang thu-moi-truong.html đang mở.
update public.thu_ket_noi set gia_tri = gia_tri + 1, cap_nhat_luc = now() where id = 1 returning *;
