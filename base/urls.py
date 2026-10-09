
from django.urls import  path, include
from .LoadDataAPI.importData import (load_student,load_curr,load_registration)








urlpatterns = [
    path('load-student',load_student, name='load_student'),
    path('load-curr',load_curr, name='load_curr'),
    path('load-reg',load_registration, name='load_registration'),
  
]