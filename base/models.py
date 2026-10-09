from django.db import models
from django.contrib import messages
from django.shortcuts import redirect
from users.models import User

  

class Setting(models.Model):
    semester_name_choices = (
        ("FIRST SEMESTER", "FIRST SEMESTER"),
        ("SECOND SEMESTER", "SECOND SEMESTER"),
	("THIRD SEMESTER", "THIRD SEMESTER")
    )
    semester_code_choices = (
        (1, 1),
        (2, 2),
 	(3, 3)
    )
    status_choices = (
        ("NONE", "NONE"),
        ("ACTIVE", "ACTIVE")
    )
     
    session = models.CharField(max_length=9, null=False, blank=False)
    semester_name = models.CharField(choices=semester_name_choices, max_length=50, null=False, blank=False)
    semester_code = models.IntegerField(choices=semester_code_choices, null=False, blank=False)
    status = models.CharField(choices=status_choices ,max_length=15, default='NONE', null=True, blank=True)
    semester_is_open = models.BooleanField(default=False)  
    last_updated_by = models.ForeignKey('users.User', on_delete=models.RESTRICT, related_name='settings_user_related',to_field='id',blank=True,null=True)
    created = models.DateTimeField(auto_now_add=True)
    updated = models.DateTimeField(auto_now=True)
    
    class Meta:
        db_table = "settings"
        unique_together = ('session','semester_name','semester_code')

    def __str__(self) -> str:
        return f"{self.semester_name} {self.session}"
    
    def save(self, *args, **kwargs):
        if(len(self.session)<9):
            return redirect('registerPage')
        if self.status == "ACTIVE":
            Setting.objects.filter(status="ACTIVE").update(status="NONE",semester_is_open=False)
        super(Setting, self).save(*args, *kwargs)








