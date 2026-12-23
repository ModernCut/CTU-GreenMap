-- CT-01, việc 3.5. Gán vai trò cho 4 tài khoản demo.
-- Thay 4 chỗ EMAIL_... NGAY TRONG SQL EDITOR rồi bấm Run. Không lưu email vào file này, vì kho công khai.
-- Chạy sau 01 và 02. Chạy lại được khi muốn đổi vai trò.
do $$
declare
  r record;
  v_id uuid;
begin
  for r in select * from (values
    ('EMAIL_NHAN_VIEN_QUAN_1', 'nhan-vien', 'CT01'),
    ('EMAIL_NHAN_VIEN_QUAN_2', 'nhan-vien', 'CT02'),
    ('EMAIL_SINH_VIEN_DEMO_1', 'sinh-vien-demo', null),
    ('EMAIL_SINH_VIEN_DEMO_2', 'sinh-vien-demo', null)
  ) x(email, vai_tro, quan) loop
    select id into v_id from auth.users where lower(email) = lower(trim(r.email));
    if v_id is null then
      raise exception 'Chưa có tài khoản %. Xem lại email đã điền, hoặc tạo trong Authentication > Users.', r.email;
    end if;
    insert into public.phan_quyen (tai_khoan, vai_tro, quan) values (v_id, r.vai_tro, r.quan)
      on conflict (tai_khoan) do update set vai_tro = excluded.vai_tro, quan = excluded.quan;
  end loop;
end $$;

select vai_tro, quan, count(*) as so_tai_khoan from public.phan_quyen group by 1, 2 order by 1, 2;
