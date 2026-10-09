from django.contrib import admin



from .models import Setting  


@admin.register(Setting)
class SettingAdmin(admin.ModelAdmin):
    list_display = ('session','semester_name','status','semester_is_open','created')
    list_filter = ('semester_is_open',)

