from django.contrib import admin

from .models import (Programme,Faculty,Department,Curriculum,Student,
                    OutstandException,Registration,Course,)



@admin.register(Faculty)
class FacultyAdmin(admin.ModelAdmin):
    fields = ['faculty','deleted']
    list_display = ['id','faculty','deleted','last_updated_by_new','created']
    list_editable = ['faculty','deleted']
    ordering = ['id']

    def save_model(self, request, obj, form, change):
        obj.last_updated_by_new = request.user
        super().save_model(request, obj, form, change)

@admin.register(Department)
class DepartmentAdmin(admin.ModelAdmin):
    fields = ['department','faculty']
    list_display = ['department','faculty','deleted','last_updated_by','created']
    list_editable = ['faculty','deleted']

    def save_model(self, request, obj, form, change):
        obj.last_updated_by = request.user
        super().save_model(request, obj, form, change)

    def delete_queryset(self, request, queryset):
       return queryset.update(deleted='Y')


@admin.register(Programme)
class ProgrammeAdmin(admin.ModelAdmin):
    fields = ['programme','programme_code','certificate_awarded_code','certificate_awarded_title','department','deleted']
    list_display = ['programme','programme_code','certificate_awarded_code','certificate_awarded_title','department','deleted','created']
    list_editable = ['deleted','programme_code','certificate_awarded_code','certificate_awarded_title','department']

    def save_model(self, request, obj, form, change):
        obj.last_updated_by = request.user
        super().save_model(request, obj, form, change)
    
    def get_actions(self, request):
        actions = super().get_actions(request)
        if 'delete_selected' in actions:
            del actions['delete_selected']
        return actions
    


@admin.register(Student)
class StudentAdmin(admin.ModelAdmin):
# 
    fields = ['matric_number','surname','firstname','othername','current_level','certificate_awarded','programme','deleted']
    list_display = ['matric_number','surname','firstname','othername','current_level','certificate_awarded','programme']
    list_editable = []
    search_fields = ('matric_number','surname','firstname','othername','current_level','certificate_awarded','programme__id','programme__programme','programme__certificate_awarded_code',)
    ordering = ('matric_number','programme',)
    list_per_page = 300


@admin.register(Curriculum)
class CurriculumAdmin(admin.ModelAdmin):
    fields = ['programme','course_code','status','semester','course_title']
    list_display = ['programme','course_code','course_title','status','semester'
                        ,'register_flag','deleted','created']
    list_editable = ['status','register_flag','deleted']

    def save_model(self, request, obj, form, change):
        obj.last_updated_by_new = request.user
        super().save_model(request, obj, form, change)



@admin.register(Registration)
class RegistrationAdmin(admin.ModelAdmin):
    fields = ['matric_number_fk','semester','session_id','course_code','score','grade','unit','status']
    list_display = ['matric_number_fk','semester','session_id','course_code','score','grade','unit','status']
    search_fields = ('matric_number_fk__matric_number','semester','session_id','course_code','score','grade','unit','status',)
    list_editable = []



@admin.register(OutstandException)
class OutstandExceptiongAdmin(admin.ModelAdmin):
    fields = ['matric_number_fk','course_code','deleted']
    list_display = ['matric_number_fk','course_code','deleted']
    list_editable = ['deleted']
    search_fields = ('matric_number_fk__matric_number','course_code',)
    ordering = ('matric_number_fk','course_code',)
    list_per_page = 200

    def save_model(self, request, obj, form, change):
        obj.last_updated_by = request.user
        super().save_model(request, obj, form, change)




@admin.register(Course)
class CourseAdmin(admin.ModelAdmin):
    fields = ['course_code','course_title','unit',]
    list_display = ['course_code','course_title','unit','status',]
    list_editable = ['course_title','unit']
    ordering = ['course_code']
    search_fields = ('course_code','course_title')
    def save_model(self, request, obj, form, change):
        obj.last_updated_by_new = request.user
        super().save_model(request, obj, form, change)
        
        