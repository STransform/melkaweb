
from django.contrib import admin
from django.http import HttpResponse
from django.urls import path, include, re_path
from django.conf import settings
from django.conf.urls.static import static
from django.views.static import serve
from django.views.generic import TemplateView
from core.views import index, search, portfolio, EventListPage, GalleryImagePage, GalleryVideoPage, Contact, BidPage
from core.mcp_api import articles as mcp_articles, categories as mcp_categories
from django.views.i18n import JavaScriptCatalog
from django.utils.translation import gettext_lazy as _
from django.conf.urls.i18n import i18n_patterns
from about_us.urls import ServicesPage,TechnologyPage
from blogs.public_views import TutorialList, TutorialDetail, TutorialFeed, tutorial_sitemap

admin.site.site_header = 'Super Administrator'

urlpatterns = [
    path('tutorials/', TutorialList.as_view(), name='tutorial_list'),
    path('tutorials/feed.xml', TutorialFeed(), name='tutorial_feed'),
    path('tutorials/sitemap.xml', tutorial_sitemap, name='tutorial_sitemap'),
    path('tutorials/<slug:slug>/', TutorialDetail.as_view(), name='tutorial_detail'),
    path('api/frontend/', include('core.frontend_api')),
    path('api/mcp/articles/', mcp_articles, name='mcp_articles'),
    path('api/mcp/articles/<int:article_id>/', mcp_articles, name='mcp_article_detail'),
    path('api/mcp/categories/', mcp_categories, name='mcp_categories'),
    path('internalAdmin/', admin.site.urls),
    path('', index, name="index"),#for homage page

    # Include your app-specific URLs here
    path('news/', include('news.urls')),
    path('blogs/', include('blogs.urls')),
    path('accounts/', include('accounts.urls')),
    path('about-us/', include('about_us.urls')),
    path('suppliers/', include('suppliers.urls')),
    path('vacancies/', include('vacancies.urls')),
    path('documents/', include('documents.urls')),  
    path('dashboard/', include('dashboard.urls')), # URLs for internal dashboards
    path('taskmanager/', include('task_manager.urls')),

    # direct urls
    path('search/', search, name='search'), #header search functionality
    path('portfolio/', portfolio, name='portfolio'),
    path("contact-us/",Contact.as_view(), name="contact_us"),
    path('events/', EventListPage.as_view(), name='events_list'),
    path('gallery-images/', GalleryImagePage.as_view(), name='gallery_images'),
    path('gallery-videos/', GalleryVideoPage.as_view(), name='gallery_videos'),
    path('bids/', BidPage.as_view(), name='bid'),
    path('jsi18n/', JavaScriptCatalog.as_view(), name='javascript-catalog'),
    path('i18n/', include('django.conf.urls.i18n')),
    
    # error urls
    path('403', TemplateView.as_view(template_name="403.html"), name="403"),
    path('404', TemplateView.as_view(template_name="404.html"), name="404"),
    path('500', TemplateView.as_view(template_name="500.html"), name="500"),
    
    path('filer/', include('filer.urls')),
    path('', include('cms.urls')),
    
    

]

def ads_txt(_request):
    return HttpResponse(
        'google.com, pub-6096088794151191, DIRECT, f08c47fec0942fa0\n',
        content_type='text/plain; charset=utf-8',
    )


urlpatterns = [
    path('ads.txt', ads_txt, name='ads_txt'),
    *i18n_patterns(*urlpatterns, prefix_default_language=False),
    re_path(r'^media/(?P<path>.*)$', serve, {'document_root': settings.MEDIA_ROOT}),
]

