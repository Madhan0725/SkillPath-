from django.contrib import admin
from django.urls import path, include

urlpatterns = [
    path("admin/", admin.site.urls),          # Django default admin
    path("api/", include("users.urls")),
   # path("api/doctor/", include("doctor.urls")),
  #  path("api/patient/", include("patient.urls")),
   # path("api/iot/", include("iot.urls")),
    #path("api/admin/", include("admin_panel.urls")),  # ✅ project admin
]

