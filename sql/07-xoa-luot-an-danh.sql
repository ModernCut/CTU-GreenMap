-- ============================ CẢNH BÁO ============================
-- MẶC ĐỊNH KHÔNG DÙNG FILE NÀY. File đặt lại thường dùng là sql/06.
-- File này XÓA HẲN mọi lượt tích điểm và check-in của MỌI tài khoản ẩn danh, KHÔNG LẤY LẠI ĐƯỢC.
-- Người đang dùng thử bằng nút "Bắt đầu" sẽ thấy điểm của họ về 0.
-- Chỉ chạy khi Chủ dự án muốn dashboard sạch trước giờ trình bày.
-- ===================================================================
begin;
lock table public.luot_tich_diem, public.check_in in share row exclusive mode;
delete from public.luot_tich_diem l using auth.users u where u.id = l.tai_khoan and u.is_anonymous;
delete from public.check_in c using auth.users u where u.id = c.tai_khoan and u.is_anonymous;
commit;

select sum(luot_demo) as luot_phat_sinh_con_lai, sum(check_in_demo) as check_in_phat_sinh_con_lai from public.thong_ke;
