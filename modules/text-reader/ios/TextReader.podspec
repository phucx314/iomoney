Pod::Spec.new do |s|
  s.name           = 'TextReader'
  s.version        = '1.0.0'
  s.summary        = 'Reads the text in a picture on the phone'
  s.description    = 'Reads the text in a picture with the Vision framework, on the phone.'
  s.license        = 'MIT'
  s.author         = 'IOMoney'
  s.homepage       = 'https://github.com/phucx314/iomoney'
  s.platforms      = { :ios => '15.1' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.frameworks = 'Vision'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }

  s.source_files = '**/*.{h,m,swift}'
end
