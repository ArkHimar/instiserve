from django.contrib.auth.models import AbstractBaseUser, PermissionsMixin
from django.contrib.auth.base_user import BaseUserManager
from django.db import models
from django.utils import timezone
from django.utils.translation import gettext_lazy as _




class UserManager(BaseUserManager):
    def create_user(self, email, password=None, **extra_fields):
        if not email:
            raise ValueError(_('The Email must be set'))
        user = self.model(email= self.normalize_email(email), **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields.setdefault('is_staff', True)
        extra_fields.setdefault('is_superuser', True)
        extra_fields.setdefault('is_active', True)
        if extra_fields.get('is_staff') is not True:
            raise ValueError(_('Superuser must have is_staff=True.'))
        if extra_fields.get('is_superuser') is not True:
            raise ValueError(_('Superuser must have is_superuser=True.'))
        return self.create_user(email, password, **extra_fields)
    

class User(AbstractBaseUser, PermissionsMixin):
    ROLE_CHOICES = [('LECTURER', 'LECTURER'),('ADMIN', 'ADMIN'),]

    email = models.EmailField(_('email address'), unique=True)
    role = models.CharField(max_length=45, choices=ROLE_CHOICES, default='LECTURER')
    surname = models.CharField(max_length=45,blank=True,null=True, )
    firstname = models.CharField(max_length=45,blank=True,null=True, )
    othername = models.CharField(max_length=45,blank=True,null=True, )
    programme = models.ForeignKey('students.Programme', related_name='programme_semester_role_related', on_delete=models.RESTRICT,to_field='id',blank=True,null=True,)
    department = models.ForeignKey('students.Department', related_name='department_semester_role_related', on_delete=models.RESTRICT,to_field='id',blank=True,null=True,)
    faculty = models.ForeignKey('students.Faculty', related_name='faculty_semester_role_related', on_delete=models.RESTRICT,to_field='id',blank=True,null=True,)
    semester_session = models.ForeignKey('base.Setting',blank=True,null=True, on_delete=models.RESTRICT)
    is_active = models.BooleanField(default=False)
    is_admin = models.BooleanField(default=False)
    is_staff = models.BooleanField(default=False)
    otp = models.CharField(max_length=6, blank=True, null=True, unique=True)
    date_joined = models.DateTimeField(default=timezone.now)
    created = models.DateTimeField(auto_now_add=True)
    updated = models.DateTimeField(auto_now=True)

 
    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = []

    objects = UserManager()
    ordering = ['-created']
    class Meta:
        db_table = "t_users"

    def __str__(self):
        return self.email  
    
    
    @property
    def is_lect(self):
        if self.role == 'LECTURER':
            return True
        return False
    
    @property
    def is_admin_user(self):
        if self.role == 'ADMIN':
            return True
        return False
   
    

class LecturerCourse(models.Model):
    class Status(models.TextChoices):
        PENDING = "PENDING", 'PENDING' 
        APPROVED = "APPROVED", 'APPROVED' 
    course_code = models.CharField(max_length=45, null=False,blank=False)
    lecturer = models.ForeignKey('users.User', related_name='LecCourse_lecturer_rn', to_field='email', on_delete=models.RESTRICT, null=False,blank=False)
    status =  models.CharField(max_length=15, choices=Status.choices, default=Status.PENDING)
    settings = models.ForeignKey('base.Setting', related_name='LecCourse_settings_rn', on_delete=models.RESTRICT, null=False,blank=False)
    programme = models.ForeignKey('students.Programme', on_delete=models.RESTRICT,blank=True, null=True)
    department = models.ForeignKey('students.Department', on_delete=models.RESTRICT, to_field='id',blank=True, null=True)
    approved_by = models.ForeignKey('users.User', related_name='LecCourse_approved_by_rn', to_field='email',blank=True,null=True, on_delete=models.RESTRICT)
    approved_at = models.DateTimeField(auto_now_add=True)
    approval_details = models.TextField(blank=True, null=True)
    created = models.DateTimeField(auto_now_add=True)
    updated = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "ug_lecturers_courses"
        unique_together = ('course_code', 'lecturer','settings') 

    def __str__(self) -> str:
        return f"{self.course_code} - {self.lecturer}"








